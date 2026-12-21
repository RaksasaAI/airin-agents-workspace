import { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import * as fsPromises from "node:fs/promises";
import {
  chmod,
  link,
  lstat,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { AIRIN_API_VERSION, type AirinApiError } from "@airin/core";
import {
  type Database as AirinDatabase,
  createDatabase,
  createPostgresAdapter,
} from "@airin/db";
import * as fflate from "fflate";
// The legacy SQLite schema, to build a format-1 archive.
import { migrateDatabase } from "../../../../packages/db/src/migrate";
import {
  AIRIN_EXPORT_MANIFEST,
  AIRIN_ORG_EXPORT_MANIFEST,
  cleanupDataPortabilityTempDirs,
  createAirinDataExport,
  createAirinDataExportFile,
  createAirinOrgDataExport,
  DATA_IMPORT_LIMITS,
  decodeArchiveRequestData,
  MAX_IMPORT_ARCHIVE_BYTES,
  MAX_IMPORT_ENTRIES,
  MAX_IMPORT_ENTRY_BYTES,
  MAX_IMPORT_UNCOMPRESSED_BYTES,
  previewAirinDataImport,
  restoreAirinDataImport,
  retireAppUserData,
  SETUP_IMPORT_LIMITS,
} from "./data-portability";
import { MeetingStore } from "./google-meet/store";
import { ManagedSecrets } from "./managed-secrets";
import { writeBackup } from "./scheduled-backup";

let rootDir = "";

const openDatabases: AirinDatabase[] = [];

/** An in-memory Postgres (PGlite) database with foreign keys on. */
async function openDatabase(): Promise<AirinDatabase> {
  const database = await createDatabase(":memory:");
  openDatabases.push(database);

  return database;
}

afterEach(async () => {
  await Promise.all(openDatabases.splice(0).map((db) => db.close()));
});

beforeEach(async () => {
  rootDir = await mkdtemp(join(tmpdir(), "airin-data-portability-test-"));
});

// The entry-budget test creates 10,000 files; Windows deletion needs its own budget.
afterEach(async () => {
  if (rootDir) {
    await rm(rootDir, {
      force: true,
      maxRetries: 5,
      recursive: true,
      retryDelay: 100,
    });
    rootDir = "";
  }
}, 30_000);

describe("Airin data portability", () => {
  test("backup restore preserves current publication authority and shared history", async () => {
    const database = await openDatabase();
    const sql = database.sql;
    await sql.exec(
      "INSERT INTO organizations (id,name,slug,created_at,updated_at) VALUES ('parent','Parent','parent','now','now')"
    );
    await sql.exec(
      "INSERT INTO organizations (id,name,slug,parent_org_id,created_at,updated_at) VALUES ('team','Team','team','parent','now','now')"
    );

    for (const id of ["active", "revoked", "deleted", "replaced"]) {
      await sql.run(
        "INSERT INTO profiles (id,name,org_id,created_at,updated_at) VALUES ($1,$2,'parent','now','now')",
        [id, id]
      );
      await database.adapter.publishOrgSharedResource({
        createdAt: "now",
        id: `${id}_publication`,
        orgId: "parent",
        resourceId: id,
        resourceKind: "agent",
        updatedAt: "now",
      });
    }

    const instance = await database.adapter.createSharedAgentInstance(
      "team",
      "revoked_publication",
      "shared_instance",
      "now"
    );

    await sql.exec(
      "INSERT INTO profiles (id,name,org_id,created_at,updated_at) VALUES ('unpublished','Unpublished','parent','now','now')"
    );
    await sql.run(
      "INSERT INTO sessions (id,profile_id,channel,org_id,created_at,updated_at) VALUES ('history',$1,'web','team','now','now')",
      [instance.id]
    );
    await sql.exec(
      "INSERT INTO session_messages (id,session_id,seq,payload,created_at) VALUES ('message','history',0,'{\"role\":\"user\",\"content\":\"Team history\"}','now')"
    );
    const workspace = join(rootDir, "orgs", "team", "profiles", instance.id);
    await mkdir(workspace, { recursive: true });
    await writeFile(join(workspace, "MEMORY.md"), "Team memory");

    const backup = await createAirinDataExport({
      database: sql,
      databasePath: null,
      rootDir,
    });

    const entries = Object.keys(fflate.unzipSync(backup.data));
    expect(entries).toContain("airin-db/schema.json");
    expect(entries).toContain("airin-db/public/profiles.jsonl");
    expect(entries).not.toContain("airin-db/public/schema_migrations.jsonl");
    await sql.exec("DELETE FROM profiles WHERE id = 'deleted'");
    await sql.exec(
      "UPDATE org_shared_resources SET resource_id = 'unpublished' WHERE id = 'replaced_publication'"
    );
    await restoreAirinDataImport(backup.data, {
      beforeReplace: async () => {
        await sql.exec(
          "DELETE FROM org_shared_resources WHERE id = 'revoked_publication'"
        );
      },
      confirm: true,
      database: sql,
      databasePath: null,
      rootDir,
    });

    expect(
      await sql.many(
        "SELECT id, parent_org_id FROM organizations WHERE id IN ('parent','team') ORDER BY id"
      )
    ).toEqual([
      { id: "parent", parent_org_id: null },
      { id: "team", parent_org_id: "parent" },
    ]);
    expect(
      await sql.many("SELECT id FROM org_shared_resources ORDER BY id")
    ).toEqual([{ id: "active_publication" }]);
    expect(
      await sql.one("SELECT id FROM profiles WHERE id = 'deleted'")
    ).toEqual({ id: "deleted" });
    expect(
      await sql.many(
        "SELECT profile_id, team_org_id, source_profile_id, publication_id FROM shared_agent_instances"
      )
    ).toEqual([
      {
        profile_id: instance.id,
        publication_id: "revoked_publication",
        source_profile_id: "revoked",
        team_org_id: "team",
      },
    ]);
    expect(
      await sql.many("SELECT session_id, payload FROM session_messages")
    ).toEqual([
      {
        payload: '{"role":"user","content":"Team history"}',
        session_id: "history",
      },
    ]);
    expect(await readFile(join(workspace, "MEMORY.md"), "utf8")).toBe(
      "Team memory"
    );
    expect(await readdir(rootDir)).not.toContain("airin-db");

    const freshRoot = join(rootDir, "fresh");
    const fresh = (await openDatabase()).sql;
    await restoreAirinDataImport(backup.data, {
      confirm: true,
      database: fresh,
      databasePath: null,
      rootDir: freshRoot,
    });
    expect(
      await fresh.many(
        "SELECT id, parent_org_id FROM organizations WHERE id IN ('parent','team') ORDER BY id"
      )
    ).toEqual([
      { id: "parent", parent_org_id: null },
      { id: "team", parent_org_id: "parent" },
    ]);
    expect(await fresh.many("SELECT id FROM org_shared_resources")).toEqual([]);
    expect(
      await fresh.many("SELECT profile_id FROM shared_agent_instances")
    ).toEqual([{ profile_id: instance.id }]);
    expect(await fresh.many("SELECT id FROM session_messages")).toEqual([
      { id: "message" },
    ]);
  });

  test("team archives retain shared references and local history without parent or sibling data", async () => {
    const database = await openDatabase();
    const raw = database.sql;
    const oldConfigDir = process.env.AIRIN_CONFIG_DIR;
    process.env.AIRIN_CONFIG_DIR = rootDir;

    try {
      await raw.exec(
        "INSERT INTO organizations (id,name,slug,created_at,updated_at) VALUES ('parent','Parent','parent','now','now')"
      );
      await raw.exec(
        "INSERT INTO organizations (id,name,slug,parent_org_id,created_at,updated_at) VALUES ('team','Team','team','parent','now','now'),('sibling','Sibling','sibling','parent','now','now')"
      );
      await raw.exec(
        "INSERT INTO profiles (id,name,org_id,created_at,updated_at) VALUES ('source','Source','parent','now','now'),('sibling_profile','Sibling profile','sibling','now','now')"
      );

      const publication = await database.adapter.publishOrgSharedResource({
        createdAt: "now",
        id: "publication",
        orgId: "parent",
        resourceId: "source",
        resourceKind: "agent",
        updatedAt: "now",
      });

      const instance = await database.adapter.createSharedAgentInstance(
        "team",
        publication.id,
        "shared_instance",
        "now"
      );

      for (const [orgId, profileId, marker] of [
        ["parent", "source", "parent_private"],
        ["team", instance.id, "team_private"],
        ["sibling", "sibling_profile", "sibling_private"],
      ]) {
        const workspace = join(rootDir, "orgs", orgId, "profiles", profileId!);
        await mkdir(workspace, { recursive: true });
        await writeFile(join(workspace, "MEMORY.md"), marker!);
        await raw.run(
          "INSERT INTO sessions (id,profile_id,channel,org_id,created_at,updated_at) VALUES ($1,$2,'web',$3,'now','now')",
          [`${orgId}_session`, profileId!, orgId!]
        );
        await raw.run(
          "INSERT INTO session_messages (id,session_id,seq,payload,created_at) VALUES ($1,$2,0,$3,'now')",
          [
            `${orgId}_message`,
            `${orgId}_session`,
            JSON.stringify({ content: marker, role: "user" }),
          ]
        );
      }

      const expectedMessages =
        await database.adapter.listMessagesForSession("team_session");

      const sourceBefore = await database.adapter.getProfile("source");

      const linkBefore = await database.adapter.getSharedAgentInstance(
        "team",
        instance.id
      );

      for (const revoked of [false, true]) {
        if (revoked) {
          await database.adapter.deleteOrgSharedResource(
            "parent",
            publication.id
          );
        }

        const exported = await createAirinOrgDataExport(
          database.adapter,
          "team"
        );

        const entries = fflate.unzipSync(exported.data);

        const manifestText = Buffer.from(
          entries[AIRIN_ORG_EXPORT_MANIFEST]!
        ).toString("utf8");

        const manifest: unknown = JSON.parse(manifestText);
        expect(manifest).toMatchObject({
          organization: { id: "team", parentOrgId: "parent" },
          profiles: [
            {
              id: instance.id,
              orgId: "team",
              sharedAgent: {
                publicationId: publication.id,
                sourceOrgId: "parent",
                sourceProfileId: "source",
              },
            },
          ],
          sessions: [
            {
              id: "team_session",
              messages: expectedMessages,
              profileId: instance.id,
            },
          ],
        });
        expect(Object.keys(entries)).toEqual([
          `profiles/${instance.id}/workspace/MEMORY.md`,
          AIRIN_ORG_EXPORT_MANIFEST,
        ]);
        expect(
          Buffer.from(
            entries[`profiles/${instance.id}/workspace/MEMORY.md`]!
          ).toString()
        ).toBe("team_private");
        expect(manifestText).not.toContain("parent_private");
        expect(manifestText).not.toContain("sibling_private");
        expect(manifestText).not.toContain("sibling_profile");
        await expect(
          previewAirinDataImport(exported.data, { rootDir })
        ).rejects.toMatchObject({ status: 400 });
        await expect(
          restoreAirinDataImport(exported.data, {
            confirm: true,
            database: raw,
            databasePath: null,
            rootDir,
          })
        ).rejects.toMatchObject({ status: 400 });
        expect(await database.adapter.getProfile("source")).toEqual(
          sourceBefore
        );
        expect(
          await database.adapter.getSharedAgentInstance("team", instance.id)
        ).toEqual(linkBefore);
        expect(
          await database.adapter.listMessagesForSession("team_session")
        ).toEqual(expectedMessages);
      }
    } finally {
      if (oldConfigDir === undefined) {
        delete process.env.AIRIN_CONFIG_DIR;
      } else {
        process.env.AIRIN_CONFIG_DIR = oldConfigDir;
      }
    }
  });
  test.each([
    "workspace",
    "profile",
    "profile knowledge",
    "organization knowledge",
    "attachment",
  ] as const)(
    "team exports exclude parent bytes through linked %s paths",
    async (mode) => {
      const database = await openDatabase();
      const raw = database.sql;
      const previousConfigDir = process.env.AIRIN_CONFIG_DIR;
      process.env.AIRIN_CONFIG_DIR = rootDir;

      try {
        await raw.exec(
          "INSERT INTO organizations (id,name,slug,created_at,updated_at) VALUES ('parent','Parent','parent','now','now')"
        );
        await raw.exec(
          "INSERT INTO organizations (id,name,slug,parent_org_id,created_at,updated_at) VALUES ('team','Team','team','parent','now','now')"
        );
        await raw.exec(
          "INSERT INTO profiles (id,name,org_id,created_at,updated_at) VALUES ('source','Source','parent','now','now'),('local','Local','team','now','now')"
        );
        const parent = join(rootDir, "orgs", "parent", "profiles", "source");
        const team = join(rootDir, "orgs", "team", "profiles", "local");
        const parentKnowledge = join(parent, "knowledge-base");
        await mkdir(parentKnowledge, { recursive: true });
        await mkdir(join(parent, "artifacts"));
        await writeFile(
          join(parent, "artifacts", "private.txt"),
          "parent_secret"
        );
        await mkdir(join(rootDir, "orgs", "team", "profiles"), {
          recursive: true,
        });
        await writeFile(join(parent, "MEMORY.md"), "parent_secret");
        await writeFile(
          join(parentKnowledge, "private.txt"),
          "parent_unpublished"
        );

        if (mode === "profile") {
          await symlink(parent, team, "dir");
        } else {
          await mkdir(team, { recursive: true });
          await writeFile(join(team, "SOUL.md"), "team_identity");

          if (mode === "workspace") {
            await symlink(join(parent, "MEMORY.md"), join(team, "MEMORY.md"));
          } else if (mode === "attachment") {
            await mkdir(join(team, "attachments"));
            await symlink(
              join(parent, "MEMORY.md"),
              join(team, "attachments", "linked")
            );
            await raw.exec(
              "INSERT INTO sessions (id,profile_id,channel,org_id,created_at,updated_at) VALUES ('conversation','local','web','team','now','now')"
            );
            await raw.exec(
              "INSERT INTO attachments (id,org_id,profile_id,session_id,channel,kind,media_type,size_bytes,storage_path,created_at) VALUES ('linked','team','local','conversation','web','image','image/png',13,'unused','now')"
            );
          } else {
            const destination =
              mode === "profile knowledge"
                ? join(team, "knowledge-base")
                : join(rootDir, "orgs", "team", "knowledge-base");

            await symlink(parentKnowledge, destination, "dir");
          }
        }

        const exported = await createAirinOrgDataExport(
          database.adapter,
          "team"
        );

        const entries = fflate.unzipSync(exported.data);
        expect(Object.keys(entries)).toEqual(
          mode === "profile"
            ? [AIRIN_ORG_EXPORT_MANIFEST]
            : ["profiles/local/workspace/SOUL.md", AIRIN_ORG_EXPORT_MANIFEST]
        );

        const bytes = Object.values(entries)
          .map((entry) => Buffer.from(entry).toString("utf8"))
          .join("\n");

        expect(bytes).not.toContain("parent_secret");
        expect(bytes).not.toContain("parent_unpublished");

        if (mode === "attachment") {
          expect(
            JSON.parse(
              Buffer.from(entries[AIRIN_ORG_EXPORT_MANIFEST]!).toString()
            )
          ).toMatchObject({
            sessions: [
              {
                attachments: [{ id: "linked", path: null }],
                id: "conversation",
              },
            ],
          });
        }

        if (mode !== "profile") {
          expect(
            Buffer.from(entries["profiles/local/workspace/SOUL.md"]!).toString()
          ).toBe("team_identity");
        }

        expect(await readFile(join(parent, "MEMORY.md"), "utf8")).toBe(
          "parent_secret"
        );
        expect(
          await readFile(join(parentKnowledge, "private.txt"), "utf8")
        ).toBe("parent_unpublished");
      } finally {
        if (previousConfigDir === undefined) {
          delete process.env.AIRIN_CONFIG_DIR;
        } else {
          process.env.AIRIN_CONFIG_DIR = previousConfigDir;
        }
      }
    }
  );

  test("retirement preserves private bytes outside workspaces and normal exports, including orphan folders", async () => {
    const database = await openDatabase();
    const raw = database.sql;
    const oldConfigDir = process.env.AIRIN_CONFIG_DIR;
    process.env.AIRIN_CONFIG_DIR = rootDir;

    try {
      await raw.exec(
        "INSERT INTO organizations (id,name,slug,created_at,updated_at) VALUES ('o','Org','o','now','now')"
      );
      await raw.exec(
        "INSERT INTO profiles (id,name,org_id,created_at,updated_at) VALUES ('p','Profile','o','now','now')"
      );
      await raw.exec(
        "INSERT INTO sessions (id,profile_id,channel,app_user_id,created_at,updated_at) VALUES ('old','p','web','alice','now','now')"
      );
      await raw.exec(
        "INSERT INTO attachments (id,org_id,profile_id,session_id,channel,kind,media_type,size_bytes,storage_path,created_at) VALUES ('attachment','o','p','old','web','image','image/png',7,'unused','now')"
      );
      const profile = join(rootDir, "orgs", "o", "profiles", "p");
      const history = join(rootDir, "orgs", "o", "session-history");
      await mkdir(join(profile, "users", "orphan", "artifacts"), {
        recursive: true,
      });
      await mkdir(join(profile, "attachments"), { recursive: true });
      await mkdir(history, { recursive: true });
      await writeFile(join(profile, "MEMORY.md"), "shared memory");
      await writeFile(
        join(profile, "users", "orphan", "artifacts", "secret.txt"),
        "private artifact"
      );
      await writeFile(
        join(profile, "attachments", "attachment"),
        "private attachment"
      );
      await writeFile(join(history, "old.jsonl"), "private history");

      const legacyBackup = await createAirinDataExport({
        database: raw,
        databasePath: null,
        rootDir,
      });

      await retireAppUserData(rootDir, raw);
      await retireAppUserData(rootDir, raw);
      const retired = join(rootDir, "retired-app-users", "o", "p");
      expect(
        await readFile(
          join(retired, "users", "orphan", "artifacts", "secret.txt"),
          "utf8"
        )
      ).toBe("private artifact");
      expect(
        await readFile(join(retired, "attachments", "attachment"), "utf8")
      ).toBe("private attachment");
      expect(
        await readFile(join(retired, "session-history", "old.jsonl"), "utf8")
      ).toBe("private history");
      expect(
        await Bun.file(
          join(profile, "users", "orphan", "artifacts", "secret.txt")
        ).exists()
      ).toBe(false);
      expect(await readFile(join(profile, "MEMORY.md"), "utf8")).toBe(
        "shared memory"
      );

      if (process.platform !== "win32") {
        expect((await lstat(retired)).mode % 0o1000).toBe(0o700);
        expect(
          (await lstat(join(retired, "attachments", "attachment"))).mode %
            0o1000
        ).toBe(0o600);
      }

      const normal = fflate.unzipSync(
        (await createAirinOrgDataExport(database.adapter, "o")).data
      );

      expect(JSON.stringify(Object.keys(normal))).not.toContain(
        "retired-app-users"
      );
      expect(
        Buffer.concat(
          Object.values(normal).map((value) => Buffer.from(value))
        ).toString()
      ).not.toContain("private artifact");

      const backup = await createAirinDataExport({
        database: raw,
        databasePath: null,
        rootDir,
      });

      expect(
        fflate.unzipSync(backup.data)[
          "retired-app-users/o/p/attachments/attachment"
        ]
      ).toEqual(new Uint8Array(Buffer.from("private attachment")));
      await restoreAirinDataImport(legacyBackup.data, {
        confirm: true,
        database: raw,
        databasePath: null,
        rootDir,
      });
      expect(
        await readFile(join(retired, "attachments", "attachment"), "utf8")
      ).toBe("private attachment");
      expect(
        await raw.one("SELECT app_user_id FROM sessions WHERE id='old'")
      ).toEqual({ app_user_id: "alice" });
    } finally {
      if (oldConfigDir === undefined) {
        delete process.env.AIRIN_CONFIG_DIR;
      } else {
        process.env.AIRIN_CONFIG_DIR = oldConfigDir;
      }
    }
  });

  test("retirement resumes an interrupted move and refuses conflicting files or symlinks", async () => {
    const source = join(
      rootDir,
      "orgs",
      "o",
      "profiles",
      "p",
      "users",
      "alice"
    );

    const target = join(
      rootDir,
      "retired-app-users",
      "o",
      "p",
      "users",
      "alice"
    );

    await mkdir(source, { recursive: true });
    await mkdir(target, { recursive: true });
    await writeFile(join(source, "MEMORY.md"), "secret");
    await link(join(source, "MEMORY.md"), join(target, "MEMORY.md"));
    await retireAppUserData(rootDir, null);
    expect(await Bun.file(join(source, "MEMORY.md")).exists()).toBe(false);
    expect(await readFile(join(target, "MEMORY.md"), "utf8")).toBe("secret");
    await mkdir(source, { recursive: true });
    await writeFile(join(source, "MEMORY.md"), "new secret");
    await expect(retireAppUserData(rootDir, null)).rejects.toThrow();
    expect(await readFile(join(source, "MEMORY.md"), "utf8")).toBe(
      "new secret"
    );
    expect(await readFile(join(target, "MEMORY.md"), "utf8")).toBe("secret");
    await rm(join(source, "MEMORY.md"));
    await symlink(join(target, "MEMORY.md"), join(source, "escape.md"));
    await expect(retireAppUserData(rootDir, null)).rejects.toThrow();
    expect(await readFile(join(target, "MEMORY.md"), "utf8")).toBe("secret");
  });

  test("retirement skips stray files where org or profile directories are expected", async () => {
    const profile = join(
      rootDir,
      "orgs",
      "o",
      "profiles",
      "p",
      "users",
      "alice"
    );

    await mkdir(profile, { recursive: true });
    await writeFile(join(profile, "MEMORY.md"), "secret");
    // Finder drops regular files into walked directories; neither may crash boot.
    await writeFile(join(rootDir, "orgs", ".DS_Store"), "finder metadata");
    await writeFile(
      join(rootDir, "orgs", "o", "profiles", ".DS_Store"),
      "finder metadata"
    );

    await retireAppUserData(rootDir, null);

    expect(
      await readFile(
        join(
          rootDir,
          "retired-app-users",
          "o",
          "p",
          "users",
          "alice",
          "MEMORY.md"
        ),
        "utf8"
      )
    ).toBe("secret");
    expect(await readFile(join(rootDir, "orgs", ".DS_Store"), "utf8")).toBe(
      "finder metadata"
    );
  });

  test("legacy restore sanitation failure leaves live data and runtime untouched", async () => {
    await writeFile(join(rootDir, "config.ini"), "live");

    const archive = fflate.zipSync({
      ...fflate.unzipSync(
        (await createAirinDataExport({ databasePath: null, rootDir })).data
      ),
      "orgs/o/profiles/p/users/alice/MEMORY.md": Buffer.from("private"),
      "retired-app-users/o/p/users/alice/MEMORY.md": Buffer.from("conflict"),
    });

    let stopped = false;
    await expect(
      restoreAirinDataImport(archive, {
        beforeReplace: () => {
          stopped = true;
        },
        confirm: true,
        databasePath: null,
        rootDir,
      })
    ).rejects.toThrow();
    expect(stopped).toBe(false);
    expect(await readFile(join(rootDir, "config.ini"), "utf8")).toBe("live");
  });

  test("legacy restore encrypts file keys and rejects a wrong backup key before replacement", async () => {
    const previousKey = process.env.AIRIN_SECRETS_KEY;
    const key = Buffer.alloc(32, 2).toString("base64");
    process.env.AIRIN_SECRETS_KEY = key;

    try {
      const database = (await openDatabase()).sql;
      await writeFile(join(rootDir, "config.ini"), "live");

      const base = await createAirinDataExport({
        database,
        databasePath: null,
        rootDir,
      });

      const archive = fflate.zipSync({
        ...fflate.unzipSync(base.data),
        "config.ini": Buffer.from(
          "[provider.provider-a]\ntype=openai\napi_key=legacy-key\n"
        ),
      });

      await restoreAirinDataImport(archive, {
        confirm: true,
        database,
        databasePath: null,
        rootDir,
      });
      expect(await readFile(join(rootDir, "config.ini"), "utf8")).not.toContain(
        "legacy-key"
      );
      expect(
        (
          await new ManagedSecrets(
            createPostgresAdapter(database),
            key
          ).resolve("global", "provider:provider-a")
        ).value
      ).toBe("legacy-key");

      const backup = await createAirinDataExport({
        database,
        databasePath: null,
        rootDir,
      });

      const liveConfig = await readFile(join(rootDir, "config.ini"), "utf8");
      process.env.AIRIN_SECRETS_KEY = Buffer.alloc(32, 3).toString("base64");
      let replacementStarted = false;
      await expect(
        restoreAirinDataImport(backup.data, {
          beforeReplace: () => {
            replacementStarted = true;
          },
          confirm: true,
          database,
          databasePath: null,
          rootDir,
        })
      ).rejects.toThrow("cannot be decrypted");
      expect(replacementStarted).toBe(false);
      expect(await readFile(join(rootDir, "config.ini"), "utf8")).toBe(
        liveConfig
      );
    } finally {
      if (previousKey === undefined) {
        delete process.env.AIRIN_SECRETS_KEY;
      } else {
        process.env.AIRIN_SECRETS_KEY = previousKey;
      }
    }
  });

  test("built-in Meet data round-trips through the database dump while excluding temporary audio", async () => {
    const database = (await openDatabase()).sql;
    const directory = join(rootDir, "orgs", "a", "meet");
    const store = new MeetingStore(directory, "a", database);

    const meeting = await store.importFile(
      "notes.md",
      "Saved meeting",
      "alice"
    );

    await mkdir(join(directory, "audio"), { recursive: true });
    await writeFile(join(directory, "audio", "temporary.wav"), "audio");

    const exported = await createAirinDataExport({
      database,
      databasePath: null,
      rootDir,
    });

    const files = Object.keys(fflate.unzipSync(exported.data));
    expect(files).toContain("airin-db/public/google_meet_meetings.jsonl");
    expect(files.some((path) => path.endsWith(".sqlite"))).toBe(false);
    expect(files.some((path) => path.includes("audio/"))).toBe(false);
    await database.exec("DELETE FROM google_meet_meetings");
    await restoreAirinDataImport(exported.data, {
      confirm: true,
      database,
      rootDir,
    });
    const restored = new MeetingStore(directory, "a", database);
    expect(
      (await restored.transcript(meeting.id, 0))
        .map((segment) => segment.text)
        .join("")
    ).toBe("Saved meeting");
  });

  test("round-trips a backup at the restore entry-byte limit", async () => {
    const filePath = join(rootDir, "at-budget.bin");
    await writeFile(filePath, Buffer.alloc(MAX_IMPORT_ENTRY_BYTES));

    const limits = {
      ...DATA_IMPORT_LIMITS,
      entryBytes: MAX_IMPORT_ENTRY_BYTES,
    };

    const exported = await createAirinDataExport({
      databasePath: null,
      limits,
      rootDir,
    });

    const preview = await previewAirinDataImport(exported.data, {
      limits,
      rootDir,
    });

    expect(preview.archiveFileCount).toBe(1);
    expect(preview.archiveTotalBytes).toBe(MAX_IMPORT_ENTRY_BYTES);

    const restored = await restoreAirinDataImport(exported.data, {
      confirm: true,
      limits,
      rootDir,
    });

    expect(restored.restoredFileCount).toBe(1);
    expect((await lstat(filePath)).size).toBe(MAX_IMPORT_ENTRY_BYTES);
  }, 90_000);

  test("rejects an export whose database dump exceeds the restore entry budget", async () => {
    const database = (await openDatabase()).sql;
    await database.run(
      "INSERT INTO organizations (id,name,slug,created_at,updated_at) VALUES ('o',$1,'o','now','now')",
      ["x".repeat(4096)]
    );

    await expect(
      createAirinDataExport({
        database,
        databasePath: null,
        limits: { ...DATA_IMPORT_LIMITS, entryBytes: 2048 },
        rootDir,
      })
    ).rejects.toMatchObject({ status: 413 });
    expect(await readdir(rootDir)).toEqual([]);
    expect(
      await database.one<{ size: number }>(
        "SELECT length(name) AS size FROM organizations"
      )
    ).toEqual({ size: 4096 });
  });

  test("counts the manifest against the export entry budget", async () => {
    for (let start = 0; start < MAX_IMPORT_ENTRIES; start += 100) {
      await Promise.all(
        Array.from({ length: 100 }, (_, index) =>
          writeFile(join(rootDir, `empty-${start + index}.txt`), "")
        )
      );
    }

    await expect(
      createAirinDataExport({ databasePath: null, rootDir })
    ).rejects.toMatchObject({ status: 413 });
    expect((await readdir(rootDir)).length).toBe(MAX_IMPORT_ENTRIES);
  }, 90_000);

  test("counts the manifest against the export expanded-byte budget", async () => {
    for (let index = 0; index < 5; index += 1) {
      await writeFile(join(rootDir, `part-${index}.bin`), "original");
    }

    await expect(
      createAirinDataExport({
        databasePath: null,
        limits: { ...DATA_IMPORT_LIMITS, uncompressedBytes: 7 },
        rootDir,
      })
    ).rejects.toMatchObject({ status: 413 });

    expect((await readdir(rootDir)).length).toBe(5);
  });

  test("skips files and folders deleted while the export runs", async () => {
    const files = join(rootDir, "orgs/acme/files");
    await mkdir(join(files, "0"), { recursive: true });
    await mkdir(join(files, "1"), { recursive: true });
    await mkdir(join(files, "2"), { recursive: true });
    await writeFile(join(rootDir, "config.ini"), "ok");
    await writeFile(join(files, "0/before-read.txt"), "b");
    await writeFile(join(files, "0/kept.txt"), "c");
    await writeFile(join(files, "1/gone.txt"), "d");
    await writeFile(join(files, "2/replaced.txt"), "e");

    const realReaddir = fsPromises.readdir;

    const readdirMock = spyOn(fsPromises, "readdir").mockImplementation(
      // SAFETY: the wrapper forwards its arguments to the real readdir unchanged.
      (async (...args: Parameters<typeof realReaddir>) => {
        if (args[0] === join(files, "1")) {
          await rm(args[0], { force: true, recursive: true });
        }

        if (args[0] === join(files, "2")) {
          await rm(args[0], { force: true, recursive: true });
          await writeFile(args[0], "now a file");
        }

        const entries = await realReaddir(...args);

        // This file is in the inventory, then gone before the export opens it.
        if (args[0] === join(files, "0")) {
          await rm(join(files, "0/before-read.txt"), { force: true });
        }

        return entries;
      }) as typeof realReaddir
    );

    let result: Awaited<ReturnType<typeof createAirinDataExport>>;

    try {
      result = await createAirinDataExport({ databasePath: null, rootDir });
    } finally {
      readdirMock.mockRestore();
    }

    const prefix = "orgs/acme/files";
    const entries = fflate.unzipSync(result.data);
    expect(Object.keys(entries)).toContain("config.ini");
    expect(Object.keys(entries)).toContain(`${prefix}/0/kept.txt`);
    expect(Object.keys(entries)).not.toContain(`${prefix}/0/before-read.txt`);
    expect(result.manifest.fileCount).toBe(2);
    expect(result.manifest.skipped.map((item) => item.path).sort()).toEqual([
      `${prefix}/0/before-read.txt`,
      `${prefix}/1`,
      `${prefix}/2`,
    ]);
  });

  test("fails the export when a config file is deleted while it runs", async () => {
    await writeFile(join(rootDir, "config.ini"), "ok");
    const realReadFile = fsPromises.readFile;

    const readMock = spyOn(fsPromises, "readFile").mockImplementation(
      // SAFETY: the wrapper forwards its arguments to the real readFile unchanged.
      (async (...args: Parameters<typeof realReadFile>) => {
        if (args[0] === join(rootDir, "config.ini")) {
          await rm(args[0], { force: true });
        }

        return await realReadFile(...args);
      }) as typeof realReadFile
    );

    try {
      await expect(
        createAirinDataExport({ databasePath: null, rootDir })
      ).rejects.toMatchObject({ code: "ENOENT" });
    } finally {
      readMock.mockRestore();
    }
  });

  test.each(["notes.txt", "config.ini"])(
    "names %s when the server cannot read it",
    async (name) => {
      await writeFile(join(rootDir, name), "ok");
      const realReadFile = fsPromises.readFile;
      const realOpen = fsPromises.open;

      const denied = () =>
        Object.assign(new Error("denied"), { code: "EPERM" });

      const readMock = spyOn(fsPromises, "readFile").mockImplementation(
        // SAFETY: the wrapper forwards its arguments to the real readFile unchanged.
        (async (...args: Parameters<typeof realReadFile>) => {
          if (args[0] === join(rootDir, name)) {
            throw denied();
          }

          return await realReadFile(...args);
        }) as typeof realReadFile
      );

      const openMock = spyOn(fsPromises, "open").mockImplementation(
        // SAFETY: the wrapper forwards its arguments to the real open unchanged.
        (async (...args: Parameters<typeof realOpen>) => {
          if (args[0] === join(rootDir, name)) {
            throw denied();
          }

          return await realOpen(...args);
        }) as typeof realOpen
      );

      try {
        await expect(
          createAirinDataExport({ databasePath: null, rootDir })
        ).rejects.toMatchObject({
          message: expect.stringContaining(name),
          status: 409,
        });
      } finally {
        readMock.mockRestore();
        openMock.mockRestore();
      }
    }
  );

  // chmod does nothing on Windows, and root lists a mode 000 folder anyway.
  describe.skipIf(process.platform === "win32" || process.getuid?.() === 0)(
    "real unreadable folders",
    () => {
      test.each([
        "orgs",
        "orgs/o1",
        "orgs/o1/plugins",
        "orgs/o1/profiles/p1",
        "backups",
      ])("names %s when the server cannot list it", async (folder) => {
        await mkdir(join(rootDir, "orgs/o1/plugins/p/db"), { recursive: true });
        await mkdir(join(rootDir, "orgs/o1/profiles/p1"), { recursive: true });
        await mkdir(join(rootDir, "backups"), { recursive: true });
        await writeFile(join(rootDir, "orgs/o1/profiles/p1/SOUL.md"), "soul");
        await writeFile(join(rootDir, "backups/notes.txt"), "ok");
        await chmod(join(rootDir, folder), 0o000);

        try {
          const refusal = await createAirinDataExport({
            databasePath: null,
            rootDir,
          }).then(
            () => null,
            (error: Error & { status?: number }) => error
          );

          expect(refusal?.status).toBe(409);
          expect(refusal?.message).toContain(folder);
          expect(refusal?.message).not.toContain(rootDir);
        } finally {
          // Lets afterEach delete the folder.
          await chmod(join(rootDir, folder), 0o700);
        }
      });
    }
  );

  // chmod does nothing on Windows, and root opens a mode 000 database anyway.
  describe.skipIf(process.platform === "win32" || process.getuid?.() === 0)(
    "real unreadable databases and data root",
    () => {
      test.each([
        "orgs/o1/plugins/p/db/data.sqlite",
        "orgs/o1/meet/meetings.sqlite",
      ])("names %s when the server cannot read it", async (blocked) => {
        for (const path of [
          "orgs/o1/plugins/p/db/data.sqlite",
          "orgs/o1/meet/meetings.sqlite",
        ]) {
          await mkdir(dirname(join(rootDir, path)), { recursive: true });
          await writeFile(join(rootDir, path), "not yet imported");
        }

        await chmod(join(rootDir, blocked), 0o000);

        const refusal = await createAirinDataExport({
          database: null,
          databasePath: null,
          rootDir,
        }).then(
          () => null,
          (error: Error & { status?: number }) => error
        );

        expect(refusal?.status).toBe(409);
        expect(refusal?.message).toStartWith(
          `Cannot export a restorable backup: the server cannot read ${blocked}.`
        );
        expect(refusal?.message).not.toContain(rootDir);
      });

      test("names the data folder when the server cannot list the root", async () => {
        await writeFile(join(rootDir, "notes.txt"), "ok");
        // Keeps write and search, as a volume can after a change of owner.
        await chmod(rootDir, 0o300);

        try {
          const refusal = await createAirinDataExport({
            databasePath: null,
            rootDir,
          }).then(
            () => null,
            (error: Error & { status?: number }) => error
          );

          expect(refusal?.status).toBe(409);
          expect(refusal?.message).toStartWith(
            "Cannot export a restorable backup: the server cannot read the data folder."
          );
          expect(refusal?.message).not.toContain(rootDir);
        } finally {
          // Lets afterEach delete the folder.
          await chmod(rootDir, 0o700);
        }
      });
    }
  );

  // chmod does nothing on Windows, and root reads a mode 000 file anyway.
  test.skipIf(process.platform === "win32" || process.getuid?.() === 0)(
    "a real unreadable file fails manual and scheduled backups by name",
    async () => {
      const relativePath = "orgs/o1/profiles/p1/SOUL.md.bak-0101";
      await mkdir(join(rootDir, "orgs/o1/profiles/p1"), { recursive: true });
      await writeFile(join(rootDir, relativePath), "soul");
      await chmod(join(rootDir, relativePath), 0o000);

      const refusal = {
        message: expect.stringContaining(relativePath),
        status: 409,
      };

      const exportFile = async () => {
        const exported = await createAirinDataExportFile({
          databasePath: null,
          rootDir,
        });

        return { cleanup: exported.cleanup, path: exported.path };
      };

      await expect(exportFile()).rejects.toMatchObject(refusal);
      await expect(
        writeBackup({
          dir: join(rootDir, "backups"),
          exportFile,
          key: Buffer.alloc(32),
        })
      ).rejects.toMatchObject(refusal);
      expect(await readdir(rootDir)).toEqual(["orgs"]);
    }
  );

  test("leaves out the live database files and their Litestream state", async () => {
    const databasePath = join(rootDir, "sqlite/airin.sqlite");
    await mkdir(join(rootDir, "sqlite/.airin.sqlite-litestream/ltx/0"), {
      recursive: true,
    });
    await mkdir(join(rootDir, "sqlite/airin.pgdata"), { recursive: true });
    await writeFile(join(rootDir, "sqlite/airin.pgdata/PG_VERSION"), "17");
    await writeFile(
      join(rootDir, "sqlite/.airin.sqlite-litestream/ltx/0/a.ltx"),
      "a"
    );
    await writeFile(databasePath, "old sqlite");
    await writeFile(join(rootDir, "sqlite/notes.txt"), "kept");

    const result = await createAirinDataExport({
      database: null,
      databasePath,
      rootDir,
    });

    const entries = Object.keys(fflate.unzipSync(result.data));

    expect(entries).toContain("sqlite/notes.txt");
    expect(entries.some((name) => name.includes("airin.sqlite"))).toBe(false);
    expect(entries.some((name) => name.includes("airin.pgdata"))).toBe(false);
    expect(result.manifest.skipped.map((item) => item.path)).toEqual(
      expect.arrayContaining([
        "sqlite/.airin.sqlite-litestream",
        "sqlite/airin.pgdata",
        "sqlite/airin.sqlite",
      ])
    );
  });

  test("removes stale data portability temp dirs at startup", async () => {
    for (const name of [
      ".airin-export-old",
      ".airin-upload-old",
      ".airin-restore-old",
      ".airin-backup-old",
    ]) {
      await mkdir(join(rootDir, name), { recursive: true });
    }

    await writeFile(join(rootDir, "keep.txt"), "keep");

    await cleanupDataPortabilityTempDirs(rootDir);

    expect(await readdir(rootDir)).toEqual(["keep.txt"]);
  });

  test("rejects a ZIP result above the compressed restore budget", async () => {
    await writeFile(join(rootDir, "config.ini"), "original");

    await expect(
      createAirinDataExport({
        databasePath: null,
        limits: { ...DATA_IMPORT_LIMITS, archiveBytes: 100 },
        rootDir,
      })
    ).rejects.toMatchObject({ status: 413 });

    expect(await readFile(join(rootDir, "config.ini"), "utf8")).toBe(
      "original"
    );
  });

  test("exports plugin worker data but omits redownloadable runtime caches", async () => {
    const worker = join(rootDir, "orgs/org-1/plugins/memory/workers/server");
    await mkdir(join(worker, "cache"), { recursive: true });
    await mkdir(join(worker, "data"), { recursive: true });
    await writeFile(join(worker, "cache/server"), "binary");
    await writeFile(join(worker, "data/memory.db"), "memories");
    const result = await createAirinDataExport({ rootDir });
    expect(
      result.manifest.skipped.some((entry) => entry.path.includes("cache"))
    ).toBe(true);
    await restoreAirinDataImport(result.data, { confirm: true, rootDir });
    expect(await readFile(join(worker, "data/memory.db"), "utf8")).toBe(
      "memories"
    );
    expect(await Bun.file(join(worker, "cache/server")).exists()).toBe(false);
  });

  test("exports config root content with a manifest", async () => {
    await writeFile(join(rootDir, "config.ini"), "provider=openai");
    await writeFile(join(rootDir, "airin.db"), "sqlite");
    await writeFile(join(rootDir, "tools.js"), "module.exports = {}");

    const result = await createAirinDataExport({
      now: new Date("2026-07-01T10:00:00.000Z"),
      rootDir,
    });

    const preview = await previewAirinDataImport(result.data, { rootDir });

    expect(result.filename).toBe("airin-export-2026-07-01T10-00-00-000Z.zip");
    expect(result.manifest.kind).toBe("airin-export");
    expect(result.manifest.topLevelPaths).toEqual([
      "airin.db",
      "config.ini",
      "tools.js",
    ]);
    expect(preview.manifest.createdAt).toBe("2026-07-01T10:00:00.000Z");
    expect(preview.archiveFileCount).toBe(3);
    expect(preview.topLevelPaths).toEqual([
      "airin.db",
      "config.ini",
      "tools.js",
    ]);
  });

  test("ignores database paths outside the root", async () => {
    const outsideDb = join(
      await mkdtemp(join(tmpdir(), "airin-external-db-")),
      "airin.db"
    );

    await writeFile(join(rootDir, "config.ini"), "ok");

    try {
      const result = await createAirinDataExport({
        database: null,
        databasePath: outsideDb,
        rootDir,
      });

      expect(result.manifest.skipped).toEqual([]);
    } finally {
      await rm(join(outsideDb, ".."), { force: true, recursive: true });
    }
  });

  test("preview does not mutate existing data and restore replaces it after confirmation", async () => {
    await writeFile(join(rootDir, "config.ini"), "original");
    const exportResult = await createAirinDataExport({ rootDir });

    await writeFile(join(rootDir, "config.ini"), "changed");
    await writeFile(join(rootDir, "extra.txt"), "remove me");

    const preview = await previewAirinDataImport(exportResult.data, {
      rootDir,
    });

    expect(preview.willReplaceRoot).toBe(true);
    expect(await readFile(join(rootDir, "config.ini"), "utf8")).toBe("changed");

    const restore = await restoreAirinDataImport(exportResult.data, {
      confirm: true,
      rootDir,
    });

    expect(restore.restoredFileCount).toBe(1);
    expect(await readFile(join(rootDir, "config.ini"), "utf8")).toBe(
      "original"
    );
    await expect(
      readFile(join(rootDir, "extra.txt"), "utf8")
    ).rejects.toThrow();
    await expect(
      readFile(join(rootDir, AIRIN_EXPORT_MANIFEST), "utf8")
    ).rejects.toThrow();
  });

  test("restore keeps the root directory inode so volume mounts stay put", async () => {
    await writeFile(join(rootDir, "config.ini"), "original");
    const exportResult = await createAirinDataExport({ rootDir });
    await writeFile(join(rootDir, "config.ini"), "changed");
    const before = await lstat(rootDir);

    await restoreAirinDataImport(exportResult.data, {
      confirm: true,
      rootDir,
    });

    const after = await lstat(rootDir);
    expect(after.dev).toBe(before.dev);
    expect(after.ino).toBe(before.ino);
    expect(await readFile(join(rootDir, "config.ini"), "utf8")).toBe(
      "original"
    );

    const leftovers = (await readdir(rootDir)).filter(
      (name) =>
        name.startsWith(".airin-backup-") || name.startsWith(".airin-restore-")
    );

    expect(leftovers).toEqual([]);
  });

  test("restore keeps the embedded database open and in place while it replaces rows and files", async () => {
    const databasePath = join(rootDir, "data", "sqlite", "airin.sqlite");
    const database = await createDatabase(`file:${databasePath}`);
    openDatabases.push(database);
    const sql = database.sql;

    await writeFile(join(rootDir, "config.ini"), "original");
    await writeFile(join(rootDir, "data", "notes.txt"), "original");
    await sql.exec(
      "INSERT INTO organizations (id,name,slug,created_at,updated_at) VALUES ('kept','Kept','kept','now','now')"
    );

    const exportResult = await createAirinDataExport({
      database: sql,
      databasePath,
      rootDir,
    });

    expect(
      Object.keys(fflate.unzipSync(exportResult.data)).some((name) =>
        name.startsWith("data/sqlite/airin.pgdata")
      )
    ).toBe(false);

    await writeFile(join(rootDir, "config.ini"), "changed");
    await writeFile(join(rootDir, "data", "notes.txt"), "changed");
    await writeFile(join(rootDir, "data", "sqlite", "extra.txt"), "new");
    await sql.exec(
      "INSERT INTO organizations (id,name,slug,created_at,updated_at) VALUES ('later','Later','later','now','now')"
    );

    await restoreAirinDataImport(exportResult.data, {
      confirm: true,
      database: sql,
      databasePath,
      rootDir,
    });

    expect(await readFile(join(rootDir, "config.ini"), "utf8")).toBe(
      "original"
    );
    expect(await readFile(join(rootDir, "data", "notes.txt"), "utf8")).toBe(
      "original"
    );
    expect(
      await Bun.file(join(rootDir, "data", "sqlite", "extra.txt")).exists()
    ).toBe(false);
    expect(await sql.many("SELECT id FROM organizations ORDER BY id")).toEqual(
      expect.arrayContaining([{ id: "kept" }])
    );
    expect(
      await sql.one("SELECT id FROM organizations WHERE id = 'later'")
    ).toBeUndefined();
    expect(
      await Bun.file(
        join(rootDir, "data", "sqlite", "airin.pgdata", "PG_VERSION")
      ).exists()
    ).toBe(true);

    // The data directory still works after a reopen.
    await database.reopen();
    expect(
      await database.sql.one("SELECT id FROM organizations WHERE id = 'kept'")
    ).toEqual({ id: "kept" });
  });

  test("restore rolls back the database when moving files fails", async () => {
    const sql = (await openDatabase()).sql;
    await writeFile(join(rootDir, "config.ini"), "original");

    const exportResult = await createAirinDataExport({
      database: sql,
      databasePath: null,
      rootDir,
    });

    await writeFile(join(rootDir, "config.ini"), "changed");
    await sql.exec(
      "INSERT INTO organizations (id,name,slug,created_at,updated_at) VALUES ('later','Later','later','now','now')"
    );

    const rename = spyOn(fsPromises, "rename").mockImplementation(() =>
      Promise.reject(Object.assign(new Error("denied"), { code: "EACCES" }))
    );

    try {
      await expect(
        restoreAirinDataImport(exportResult.data, {
          confirm: true,
          database: sql,
          databasePath: null,
          rootDir,
        })
      ).rejects.toThrow("denied");
    } finally {
      rename.mockRestore();
    }

    expect(await readFile(join(rootDir, "config.ini"), "utf8")).toBe("changed");
    expect(
      await sql.one("SELECT id FROM organizations WHERE id = 'later'")
    ).toEqual({ id: "later" });
  });

  test("restore reopens the live database when it fails after closing it", async () => {
    await writeFile(join(rootDir, "config.ini"), "original");
    const exportResult = await createAirinDataExport({ rootDir });
    await writeFile(join(rootDir, "config.ini"), "changed");

    const calls: string[] = [];
    await expect(
      restoreAirinDataImport(exportResult.data, {
        afterFailedReplace: async () => {
          calls.push("reopen");
        },
        beforeReplace: async () => {
          calls.push("close");
          throw new Error("close failed");
        },
        confirm: true,
        rootDir,
      })
    ).rejects.toThrow("close failed");

    expect(calls).toEqual(["close", "reopen"]);
    expect(await readFile(join(rootDir, "config.ini"), "utf8")).toBe("changed");
  });

  test("restore keeps a live pm2 home inside the root in place", async () => {
    // The desktop app sets PM2_HOME inside its data root. Moving it away loses
    // pm2.pid, so quitting the app no longer stops the daemon and its workers.
    const sourceRoot = await mkdtemp(join(tmpdir(), "airin-pm2-source-"));

    try {
      await mkdir(join(sourceRoot, "pm2"), { recursive: true });
      await writeFile(join(sourceRoot, "pm2", "pm2.pid"), "from-archive");
      await writeFile(join(sourceRoot, "config.ini"), "restored");

      const exportResult = await createAirinDataExport({
        databasePath: null,
        rootDir: sourceRoot,
      });

      await mkdir(join(rootDir, "pm2"), { recursive: true });
      await writeFile(join(rootDir, "pm2", "pm2.pid"), "live");
      await writeFile(join(rootDir, "config.ini"), "live");
      await restoreAirinDataImport(exportResult.data, {
        confirm: true,
        databasePath: null,
        pm2Home: join(rootDir, "pm2"),
        rootDir,
      });

      expect(await readFile(join(rootDir, "pm2", "pm2.pid"), "utf8")).toBe(
        "live"
      );
      expect(await readFile(join(rootDir, "config.ini"), "utf8")).toBe(
        "restored"
      );
    } finally {
      await rm(sourceRoot, { force: true, recursive: true });
    }
  });

  test("restore keeps the log file this process writes to", async () => {
    await writeFile(join(rootDir, "config.ini"), "original");

    const exportResult = await createAirinDataExport({
      databasePath: null,
      rootDir,
    });

    await writeFile(join(rootDir, "server.log"), "live session");

    await restoreAirinDataImport(exportResult.data, {
      confirm: true,
      databasePath: null,
      pm2Home: null,
      rootDir,
      serverLog: join(rootDir, "server.log"),
    });

    expect(await readFile(join(rootDir, "server.log"), "utf8")).toBe(
      "live session"
    );
  });

  test("restore still replaces a shared directory that holds the pm2 home", async () => {
    // PM2_HOME under data/ must not freeze data/sqlite/airin.sqlite in place.
    await mkdir(join(rootDir, "data"), { recursive: true });
    await writeFile(join(rootDir, "data", "notes.txt"), "original");

    const exportResult = await createAirinDataExport({
      databasePath: null,
      rootDir,
    });

    await writeFile(join(rootDir, "data", "notes.txt"), "changed");

    await restoreAirinDataImport(exportResult.data, {
      confirm: true,
      databasePath: null,
      pm2Home: join(rootDir, "data", "pm2"),
      rootDir,
    });

    expect(await readFile(join(rootDir, "data", "notes.txt"), "utf8")).toBe(
      "original"
    );
  });

  test("restore replaces a pm2 directory that is not the live pm2 home", async () => {
    // Installs whose PM2_HOME is outside the root restore exactly as before.
    await writeFile(join(rootDir, "config.ini"), "original");

    const exportResult = await createAirinDataExport({
      databasePath: null,
      rootDir,
    });

    await mkdir(join(rootDir, "pm2"), { recursive: true });
    await writeFile(join(rootDir, "pm2", "pm2.pid"), "stale");

    await restoreAirinDataImport(exportResult.data, {
      confirm: true,
      databasePath: null,
      pm2Home: join(tmpdir(), "elsewhere", ".pm2"),
      rootDir,
    });

    expect(await Bun.file(join(rootDir, "pm2", "pm2.pid")).exists()).toBe(
      false
    );
  });

  test("restore imports the SQLite file of a format-1 archive and keeps it out of the root", async () => {
    const legacyPath = join(
      await mkdtemp(join(tmpdir(), "airin-v1-")),
      "airin.sqlite"
    );

    try {
      const legacy = new Database(legacyPath);
      migrateDatabase(legacy);
      legacy.exec(
        "INSERT INTO organizations (id,name,slug,created_at,updated_at) VALUES ('org-1','Org','org-1','now','now')"
      );
      legacy.exec(
        "INSERT INTO org_plugins (org_id,plugin_id,lifecycle_state,revision,pending_operation,created_at,updated_at) VALUES ('org-1', 'notes', 'enabled', 1, NULL, 'now', '2026-09-30T00:00:00.000Z')"
      );
      legacy.close(true);

      const archive = fflate.zipSync({
        [AIRIN_EXPORT_MANIFEST]: Buffer.from(
          JSON.stringify({
            apiVersion: AIRIN_API_VERSION,
            createdAt: "2026-01-01T00:00:00.000Z",
            fileCount: 2,
            kind: "airin-export",
            skipped: [],
            sourceRootName: "data",
            topLevelPaths: ["config.ini", "data"],
            totalBytes: 1,
            version: 1,
          })
        ),
        "config.ini": Buffer.from("restored"),
        "data/sqlite/airin.sqlite": new Uint8Array(await readFile(legacyPath)),
      });

      const sql = (await openDatabase()).sql;

      await restoreAirinDataImport(archive, {
        confirm: true,
        database: sql,
        databasePath: null,
        rootDir,
      });

      expect(await readFile(join(rootDir, "config.ini"), "utf8")).toBe(
        "restored"
      );
      expect(
        await Bun.file(join(rootDir, "data", "sqlite", "airin.sqlite")).exists()
      ).toBe(false);
      expect(await sql.many("SELECT id FROM organizations")).toEqual([
        { id: "org-1" },
      ]);
      expect(await sql.one("SELECT lifecycle_state FROM org_plugins")).toEqual({
        lifecycle_state: "disabled",
      });
    } finally {
      await rm(dirname(legacyPath), { force: true, recursive: true });
    }
  });

  test("restore disables plugins and recreates SQL sandbox schemas", async () => {
    const source = (await openDatabase()).sql;
    await source.exec(
      "INSERT INTO organizations (id,name,slug,created_at,updated_at) VALUES ('org-1','Org','org-1','now','now')"
    );
    await source.exec(
      "INSERT INTO org_plugins (org_id,plugin_id,lifecycle_state,revision,pending_operation,created_at,updated_at) VALUES ('org-1', 'notes', 'enabled', 1, NULL, 'now', '2026-09-30T00:00:00.000Z')"
    );
    await source.exec(`
      CREATE SCHEMA airin_sbx_0123456789abcdef0123;
      CREATE TABLE airin_sbx_0123456789abcdef0123.notes (
        id bigserial PRIMARY KEY,
        parent_id bigint REFERENCES airin_sbx_0123456789abcdef0123.notes (id),
        body text NOT NULL DEFAULT 'empty',
        tags text[],
        created timestamp with time zone DEFAULT now()
      );
      CREATE UNIQUE INDEX notes_body ON airin_sbx_0123456789abcdef0123.notes (body);
      INSERT INTO airin_sbx_0123456789abcdef0123.notes (id, parent_id, body, tags)
        VALUES (2, NULL, 'parent', '{a,b}'), (3, 2, 'child', NULL);
    `);

    const exportResult = await createAirinDataExport({
      database: source,
      databasePath: null,
      rootDir,
    });

    expect(Object.keys(fflate.unzipSync(exportResult.data))).toContain(
      "airin-db/airin_sbx_0123456789abcdef0123/notes.jsonl"
    );

    const live = (await openDatabase()).sql;
    await live.exec("CREATE SCHEMA airin_sbx_stale");
    await restoreAirinDataImport(exportResult.data, {
      confirm: true,
      database: live,
      databasePath: null,
      rootDir,
    });

    expect(await live.one("SELECT lifecycle_state FROM org_plugins")).toEqual({
      lifecycle_state: "disabled",
    });
    expect(
      await live.one(
        "SELECT 1 AS found FROM pg_namespace WHERE nspname = 'airin_sbx_stale'"
      )
    ).toBeUndefined();
    expect(
      await live.many(
        "SELECT id, parent_id, body, tags FROM airin_sbx_0123456789abcdef0123.notes ORDER BY id"
      )
    ).toEqual([
      { body: "parent", id: 2, parent_id: null, tags: ["a", "b"] },
      { body: "child", id: 3, parent_id: 2, tags: null },
    ]);
    // Sequences continue after the restored ids; constraints came back.
    expect(
      await live.one(
        "INSERT INTO airin_sbx_0123456789abcdef0123.notes (body) VALUES ('new') RETURNING id, body"
      )
    ).toEqual({ body: "new", id: 4 });
    await expect(
      live.exec(
        "INSERT INTO airin_sbx_0123456789abcdef0123.notes (body) VALUES ('new')"
      )
    ).rejects.toThrow();
    await expect(
      live.exec(
        "INSERT INTO airin_sbx_0123456789abcdef0123.notes (parent_id, body) VALUES (99, 'orphan')"
      )
    ).rejects.toThrow();
  });

  test("restore rejects a dump whose sandbox schema description is unsafe", async () => {
    const source = (await openDatabase()).sql;
    await source.exec(
      "CREATE SCHEMA airin_sbx_aa; CREATE TABLE airin_sbx_aa.t (x text)"
    );

    const entries = fflate.unzipSync(
      (
        await createAirinDataExport({
          database: source,
          databasePath: null,
          rootDir,
        })
      ).data
    );

    const schema = JSON.parse(
      Buffer.from(entries["airin-db/schema.json"]!).toString()
    );

    schema.schemas[1].tables[0].columns[0].type = "text); DROP TABLE users; --";
    entries["airin-db/schema.json"] = Buffer.from(JSON.stringify(schema));
    const live = (await openDatabase()).sql;
    let started = false;

    await expect(
      restoreAirinDataImport(fflate.zipSync(entries), {
        beforeReplace: () => {
          started = true;
        },
        confirm: true,
        database: live,
        databasePath: null,
        rootDir,
      })
    ).rejects.toMatchObject({ status: 400 });
    expect(started).toBe(false);
  });

  test("restore leaves the live database open when the archive is rejected", async () => {
    let closed = false;
    await expect(
      restoreAirinDataImport(Buffer.from("not a zip"), {
        beforeReplace: () => {
          closed = true;
        },
        confirm: true,
        rootDir,
      })
    ).rejects.toThrow("Invalid ZIP archive.");
    expect(closed).toBe(false);
  });

  test("restore requires explicit confirmation", async () => {
    await writeFile(join(rootDir, "config.ini"), "original");
    const exportResult = await createAirinDataExport({ rootDir });

    await expect(
      restoreAirinDataImport(exportResult.data, { confirm: false, rootDir })
    ).rejects.toThrow("Restore confirmation is required.");
  });

  test("rejects malformed archives and unsafe entry paths", async () => {
    await expect(
      previewAirinDataImport(Buffer.from("not a zip"), { rootDir })
    ).rejects.toThrow("Invalid ZIP archive.");

    const unsafe = buildUnsafeZip();
    await expect(previewAirinDataImport(unsafe, { rootDir })).rejects.toThrow(
      /Archive entry escapes restore root|invalid relative path/
    );

    const reserved = buildZipWithEntry(".airin-backup-evil/secret.txt", "{}");
    await expect(previewAirinDataImport(reserved, { rootDir })).rejects.toThrow(
      "Archive entry uses a reserved restore path"
    );
  });

  test.each([
    "notes/10:30.md",
    "notes/summary.md::$DATA",
    "notes:stream/summary.md",
  ])(
    "Windows rejects colon archive entry %s before replacing data",
    async (name) => {
      await writeFile(join(rootDir, "config.ini"), "original");

      const archive = fflate.zipSync({
        [AIRIN_EXPORT_MANIFEST]: Buffer.from(
          JSON.stringify({ kind: "airin-export", version: 1 })
        ),
        "config.ini": Buffer.from("replacement"),
        [name]: Buffer.from("synthetic"),
      });

      let closed = false;
      const platform = Object.getOwnPropertyDescriptor(process, "platform")!;
      // Exercise the Windows admission check locally; CI also runs on Windows.
      Object.defineProperty(process, "platform", { value: "win32" });

      try {
        await expect(
          previewAirinDataImport(archive, { rootDir })
        ).rejects.toMatchObject({ status: 400 });
        await expect(
          restoreAirinDataImport(archive, {
            beforeReplace: () => {
              closed = true;
            },
            confirm: true,
            databasePath: null,
            rootDir,
          })
        ).rejects.toMatchObject({ status: 400 });
      } finally {
        Object.defineProperty(process, "platform", platform);
      }

      expect(closed).toBe(false);
      expect(await readFile(join(rootDir, "config.ini"), "utf8")).toBe(
        "original"
      );
      expect(await readdir(rootDir)).toEqual(["config.ini"]);
    }
  );

  test("restores a normal nested archive entry on Windows", async () => {
    const archive = fflate.zipSync({
      [AIRIN_EXPORT_MANIFEST]: Buffer.from(
        JSON.stringify({ kind: "airin-export", version: 1 })
      ),
      "notes/summary.md": Buffer.from("retained"),
    });

    const platform = Object.getOwnPropertyDescriptor(process, "platform")!;
    Object.defineProperty(process, "platform", { value: "win32" });

    try {
      const preview = await previewAirinDataImport(archive, { rootDir });
      expect(preview.archiveFileCount).toBe(1);

      const result = await restoreAirinDataImport(archive, {
        confirm: true,
        databasePath: null,
        rootDir,
      });

      expect(result.restoredFileCount).toBe(1);
      expect(await readFile(join(rootDir, "notes/summary.md"), "utf8")).toBe(
        "retained"
      );
    } finally {
      Object.defineProperty(process, "platform", platform);
    }
  });

  test.skipIf(process.platform === "win32")(
    "restores colon archive entries on POSIX",
    async () => {
      const entries = {
        "notes:stream/summary.md": "directory",
        "notes/10:30.md": "time",
        "notes/summary.md::$DATA": "stream",
      };

      const archive = fflate.zipSync({
        [AIRIN_EXPORT_MANIFEST]: Buffer.from(
          JSON.stringify({ kind: "airin-export", version: 1 })
        ),
        ...Object.fromEntries(
          Object.entries(entries).map(([name, content]) => [
            name,
            Buffer.from(content),
          ])
        ),
      });

      const preview = await previewAirinDataImport(archive, { rootDir });
      expect(preview.archiveFileCount).toBe(3);

      const result = await restoreAirinDataImport(archive, {
        confirm: true,
        databasePath: null,
        rootDir,
      });

      expect(result.restoredFileCount).toBe(3);

      for (const [name, content] of Object.entries(entries)) {
        expect(await readFile(join(rootDir, name), "utf8")).toBe(content);
      }
    }
  );

  test("partial backup failure does not delete unbacked siblings", async () => {
    await writeFile(join(rootDir, "keep.ini"), "keep-me");
    await writeFile(join(rootDir, "move.ini"), "move-me");
    const exportResult = await createAirinDataExport({ rootDir });

    const fsPromises = await import("node:fs/promises");
    const originalRename = fsPromises.rename;
    const { spyOn } = await import("bun:test");

    const renameMock = spyOn(fsPromises, "rename").mockImplementation(
      async (from, to) => {
        const toPath = String(to);

        if (toPath.includes(".airin-backup-") && toPath.endsWith("move.ini")) {
          throw Object.assign(new Error("simulated backup failure"), {
            code: "EIO",
          });
        }

        return originalRename(from, to);
      }
    );

    try {
      await expect(
        restoreAirinDataImport(exportResult.data, { confirm: true, rootDir })
      ).rejects.toThrow("simulated backup failure");

      await expect(readFile(join(rootDir, "keep.ini"), "utf8")).resolves.toBe(
        "keep-me"
      );
      await expect(readFile(join(rootDir, "move.ini"), "utf8")).resolves.toBe(
        "move-me"
      );
    } finally {
      renameMock.mockRestore();
    }
  });

  test("rejects a base64 payload over the archive cap before decoding", () => {
    const oversized = "A".repeat(
      Math.ceil(MAX_IMPORT_ARCHIVE_BYTES / 3) * 4 + 1
    );

    let status = 0;

    try {
      decodeArchiveRequestData(oversized);
    } catch (error) {
      // SAFETY: The test fixture matches the contract used by this test.
      status = (error as AirinApiError).status;
    }

    expect(status).toBe(413);
  });

  test("rejects an archive entry declaring more than the entry cap", async () => {
    const archive = buildZipWithEntries([
      {
        content: "{}",
        declaredSize: MAX_IMPORT_ENTRY_BYTES + 1,
        name: "big.bin",
      },
    ]);

    await expect(
      previewAirinDataImport(archive, {
        limits: {
          ...DATA_IMPORT_LIMITS,
          entryBytes: MAX_IMPORT_ENTRY_BYTES,
        },
        rootDir,
      })
    ).rejects.toThrow(/big\.bin exceeds/);
  });

  test("stops an entry that inflates past its declared size", async () => {
    const manifest = Buffer.from(
      JSON.stringify({ kind: "airin-export", version: 1 })
    ).toString("utf8");

    const archive = buildZipWithEntries([
      { content: manifest, name: AIRIN_EXPORT_MANIFEST },
      {
        content: "x".repeat(1024 * 1024),
        declaredSize: 1,
        name: "bomb.bin",
      },
    ]);

    await expect(
      restoreAirinDataImport(archive, {
        confirm: true,
        databasePath: null,
        limits: SETUP_IMPORT_LIMITS,
        rootDir,
      })
    ).rejects.toThrow(/wrong size/);
  });

  test("rejects an archive with more entries than the entry-count cap", async () => {
    const archive = buildZipWithEntries(
      Array.from({ length: MAX_IMPORT_ENTRIES + 1 }, (_, index) => ({
        content: "",
        name: `empty-${index}.txt`,
      }))
    );

    await expect(previewAirinDataImport(archive, { rootDir })).rejects.toThrow(
      /entry limit/
    );
  });

  test("rejects an archive whose entries add up past the total cap", async () => {
    const count =
      Math.ceil(MAX_IMPORT_UNCOMPRESSED_BYTES / MAX_IMPORT_ENTRY_BYTES) + 1;

    const archive = buildZipWithEntries(
      Array.from({ length: count }, (_, index) => ({
        content: "{}",
        declaredSize: MAX_IMPORT_ENTRY_BYTES,
        name: `part-${index}.bin`,
      }))
    );

    await expect(
      previewAirinDataImport(archive, {
        limits: SETUP_IMPORT_LIMITS,
        rootDir,
      })
    ).rejects.toThrow(/uncompressed limit/);
  });
});

function buildZipWithEntry(name: string, content: string): Buffer {
  return buildZipWithEntries([{ content, name }]);
}

/**
 * Hand-rolled so an entry can declare an uncompressed size it does not have,
 * which is the shape the import size caps have to refuse.
 */
function buildZipWithEntries(
  entries: Array<{ content: string; declaredSize?: number; name: string }>
): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const safe = Buffer.from(entry.content, "utf8");
    const declared = entry.declaredSize ?? safe.length;
    const nameBytes = Buffer.from(entry.name);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04_03_4b_50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x08_00, 6);
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt32LE(safe.length, 18);
    localHeader.writeUInt32LE(declared, 22);
    localHeader.writeUInt16LE(nameBytes.length, 26);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02_01_4b_50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x08_00, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt32LE(safe.length, 20);
    centralHeader.writeUInt32LE(declared, 24);
    centralHeader.writeUInt16LE(nameBytes.length, 28);
    centralHeader.writeUInt32LE(offset, 42);

    locals.push(localHeader, nameBytes, safe);
    centrals.push(centralHeader, nameBytes);
    offset += localHeader.length + nameBytes.length + safe.length;
  }

  const central = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06_05_4b_50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(offset, 16);

  return Buffer.concat([...locals, central, end]);
}

function buildUnsafeZip(): Buffer {
  return buildZipWithEntry("../escape.txt", "{}");
}
