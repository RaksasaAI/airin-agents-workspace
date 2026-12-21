import { Database } from "bun:sqlite";
import { afterAll, afterEach, beforeEach, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInMemoryDatabase } from "@airin/db";
import { MeetingStore } from "./store";

const database = createInMemoryDatabase();

let dir: string;

// Each test gets its own organization, so one database serves the file.
let org: string;

let store: MeetingStore;

const open = (directory = dir, orgId = org) =>
  new MeetingStore(directory, orgId, database.sql);

const meetingUrl = "https://meet.google.com/abc-defg-hij";

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "meet-store-"));
  org = `org-${randomUUID()}`;
  store = open();
});

afterEach(() => {
  store.close();
  rmSync(dir, { force: true, recursive: true });
});

afterAll(() => database.close());

test("large imports preserve Unicode and paginate below the runner output limit", async () => {
  const text = "x".repeat(31_999) + "😀" + '"'.repeat(700_000);
  const active = await store.create(meetingUrl, "me", undefined, 1);
  const imported = await store.importFile("notes.md", text, "me");
  expect((await store.get(active.id))?.state).toBe("queued");
  expect((await store.get(imported.id))?.sourceName).toBe("notes.md");
  let cursor = 0;
  let actual = "";

  while (true) {
    const page = await store.transcript(imported.id, cursor);

    if (!page.length) {
      break;
    }

    expect(JSON.stringify(page).length).toBeLessThan(510_000);
    actual += page.map((segment) => segment.text).join("");
    cursor = page.at(-1)!.sequence;
  }

  expect(actual).toBe(text);
  expect(
    readFileSync(join(dir, "transcripts", `meeting-${imported.id}.txt`), "utf8")
  ).toBe(text);
});

test("one active meeting per org, transcripts survive closing and cannot cross tenants", async () => {
  const meeting = await store.create(meetingUrl, "user-a", "profile-a", 30);
  await expect(
    store.create(
      "https://meet.google.com/xyz-abcd-efg",
      "user-a",
      "profile-a",
      30
    )
  ).rejects.toThrow();
  await store.addSegment(meeting.id, {
    id: "turn-1",
    receivedAt: 123,
    text: "Hello",
  });
  await store.addSegment(meeting.id, {
    id: "turn-1",
    receivedAt: 123,
    text: "Hello",
  });
  expect(await store.transcript(meeting.id)).toHaveLength(1);
  expect((await store.list("user-a", "profile-a"))[0]?.preview).toBe("Hello");
  const file = join(dir, "transcripts", `meeting-${meeting.id}.txt`);
  expect(readFileSync(file, "utf8")).toBe("Hello\n");

  // Windows does not expose POSIX owner/group permission bits.
  if (process.platform !== "win32") {
    expect(statSync(file).mode % 0o1000).toBe(0o600);
  }

  expect((await store.list("user-a", "profile-a"))[0]?.transcriptFile).toBe(
    `meeting-${meeting.id}.txt`
  );

  // Another organization sees none of it and may start its own meeting.
  const other = open(dir, `${org}-b`);
  expect(await other.get(meeting.id)).toBeNull();
  expect(await other.list()).toEqual([]);
  expect(await other.transcript(meeting.id)).toEqual([]);
  expect((await other.create(meetingUrl, "user-b", undefined, 30)).id).not.toBe(
    meeting.id
  );

  await store.update(meeting.id, "finished");
  expect(
    (
      await store.create(
        "https://meet.google.com/xyz-abcd-efg",
        "user-a",
        undefined,
        30
      )
    ).id
  ).not.toBe(meeting.id);
});

test("file exports include every segment beyond the transcript page limit", async () => {
  const meeting = await store.create(meetingUrl, "me", undefined, 1);
  await database.sql.transaction(async (tx) => {
    for (let i = 0; i < 2001; i++) {
      await tx.run(
        "INSERT INTO google_meet_segments (meeting_id,id,text,received_at) VALUES ($1,$2,$3,$4)",
        [meeting.id, String(i), `Line ${i}`, i]
      );
    }
  });

  store = open();
  await store.get(meeting.id);

  const text = readFileSync(
    join(dir, "transcripts", `meeting-${meeting.id}.txt`),
    "utf8"
  );

  expect(text.split("\n")).toHaveLength(2002);
  expect(text.endsWith("Line 2000\n")).toBe(true);
});

test("existing transcripts are exported on reopen and recovery repairs partial files", async () => {
  const meeting = await store.create(meetingUrl, "me", undefined, 1);
  await store.addSegment(meeting.id, {
    id: "one",
    receivedAt: 1,
    text: "First",
  });
  await store.addSegment(meeting.id, {
    id: "two",
    receivedAt: 2,
    text: "Second",
  });
  const file = join(dir, "transcripts", `meeting-${meeting.id}.txt`);
  expect(readFileSync(file, "utf8")).toBe("First\nSecond\n");
  await store.update(meeting.id, "transcribing");
  store.close();
  rmSync(file);
  store = open();
  await store.get(meeting.id);
  expect(readFileSync(file, "utf8")).toBe("First\nSecond\n");
  writeFileSync(file, "First\n");
  await store.recover();
  expect((await store.get(meeting.id))?.state).toBe("failed");
  expect(readFileSync(file, "utf8")).toBe("First\nSecond\n");
  expect(await store.list("someone-else")).toEqual([]);
});

test("a failed file export preserves database speech for recovery", async () => {
  const meeting = await store.create(meetingUrl, "me", undefined, 1);
  writeFileSync(join(dir, "transcripts"), "blocked directory");
  await expect(
    store.addSegment(meeting.id, {
      id: "one",
      receivedAt: 1,
      text: "Keep this",
    })
  ).rejects.toThrow();
  expect((await store.transcript(meeting.id))[0]?.text).toBe("Keep this");
  rmSync(join(dir, "transcripts"));
  await store.recover();
  expect(
    readFileSync(join(dir, "transcripts", `meeting-${meeting.id}.txt`), "utf8")
  ).toBe("Keep this\n");
});

test("rejects arbitrary URLs and invalid durations before queuing a browser", async () => {
  for (const url of [
    "http://meet.google.com/abc-defg-hij",
    "https://evil.com",
    "https://meet.google.com@evil.com/abc-defg-hij",
  ]) {
    await expect(store.create(url, "user", undefined, 30)).rejects.toThrow();
  }

  await expect(
    store.create(meetingUrl, "user", undefined, 0)
  ).rejects.toThrow();
  await expect(
    store.create(meetingUrl, "user", undefined, 121)
  ).rejects.toThrow();
  expect(
    (await store.create(meetingUrl, "user", undefined, 120)).durationMinutes
  ).toBe(120);
});

test("history limits apply after actor and profile access filters", async () => {
  const own = await store.create(meetingUrl, "me", "mine", 1);
  await store.update(own.id, "finished");
  await database.sql.transaction(async (tx) => {
    for (let i = 0; i < 100; i++) {
      await tx.run(
        "INSERT INTO google_meet_meetings (id,org_id,actor_id,profile_id,url,state,created_at,updated_at,duration_minutes) VALUES ($1,$2,'other','theirs',$3,'finished',$4,$5,1)",
        [
          `${org}-${i}`,
          org,
          own.url,
          own.createdAt + i + 1,
          own.createdAt + i + 1,
        ]
      );
    }
  });

  expect((await store.list("me", "mine")).map((row) => row.id)).toEqual([
    own.id,
  ]);
  expect(await store.list("me", "theirs")).toEqual([]);
  expect((await store.list(null, "mine")).map((row) => row.id)).toEqual([
    own.id,
  ]);
  expect(await store.list()).toHaveLength(100);
});

test("titles and transcript text survive reopening the store", async () => {
  const meeting = await store.create(meetingUrl, "me", undefined, 1);
  await store.addSegment(meeting.id, {
    id: "one",
    receivedAt: 1,
    text: "Launch planning",
  });
  await store.update(meeting.id, "finished");
  store.close();
  store = open();
  expect(await store.nextUntitled()).toEqual({
    id: meeting.id,
    text: "Launch planning",
  });
  await store.setTitle(meeting.id, "Launch Plan");
  expect((await store.get(meeting.id))?.title).toBe("Launch Plan");
  expect((await store.transcript(meeting.id))[0]?.text).toBe("Launch planning");
  expect(await store.nextUntitled()).toBeNull();
});

test("speaker turns survive reopen and recording remains an exclusive active state", async () => {
  const meeting = await store.create(meetingUrl, "user", undefined, 1);

  await store.update(meeting.id, "recording");
  await expect(
    store.create(meetingUrl, "user", undefined, 1)
  ).rejects.toThrow();

  const turn = {
    endMs: 500,
    id: "0-0",
    receivedAt: 1,
    speakerId: "speaker_1",
    speakerName: "Speaker 1",
    startMs: 100,
    text: "Hello",
  };

  await store.addSegment(meeting.id, turn);
  await store.addSegment(meeting.id, turn);
  store.close();
  store = open();
  expect(await store.transcript(meeting.id)).toHaveLength(1);
  expect((await store.transcript(meeting.id))[0]).toMatchObject(turn);
  expect(
    readFileSync(join(dir, "transcripts", `meeting-${meeting.id}.txt`), "utf8")
  ).toBe("Speaker 1: Hello\n");
  await store.recover();
  expect((await store.get(meeting.id))?.state).toBe("failed");
  expect((await store.transcript(meeting.id))[0]?.speakerName).toBe(
    "Speaker 1"
  );
});

/** Writes a meetings.sqlite file the way the SQLite store left it. */
function writeLegacyFile(directory: string, orgId: string) {
  const db = new Database(join(directory, "meetings.sqlite"));
  db.exec(`CREATE TABLE tenant (id INTEGER PRIMARY KEY CHECK(id=1), orgId TEXT NOT NULL);
    CREATE TABLE meetings (
      id TEXT PRIMARY KEY, actorId TEXT NOT NULL, profileId TEXT, url TEXT NOT NULL,
      state TEXT NOT NULL, createdAt INTEGER NOT NULL, updatedAt INTEGER NOT NULL,
      durationMinutes INTEGER NOT NULL, stopRequested INTEGER NOT NULL DEFAULT 0, error TEXT,
      pendingSeconds INTEGER NOT NULL DEFAULT 0, title TEXT, sourceName TEXT);
    CREATE TABLE segments (
      sequence INTEGER PRIMARY KEY AUTOINCREMENT, meetingId TEXT NOT NULL,
      id TEXT NOT NULL, text TEXT NOT NULL, receivedAt INTEGER NOT NULL,
      speakerId TEXT, speakerName TEXT, startMs INTEGER, endMs INTEGER, UNIQUE(meetingId,id));
    CREATE TABLE extension_keys (
      id TEXT PRIMARY KEY, userId TEXT NOT NULL, keyHash TEXT NOT NULL UNIQUE, label TEXT NOT NULL,
      createdAt INTEGER NOT NULL, lastUsedAt INTEGER, expiresAt INTEGER NOT NULL, revokedAt INTEGER);`);
  db.query("INSERT INTO tenant VALUES (1, ?)").run(orgId);
  db.query(
    "INSERT INTO meetings (id,actorId,profileId,url,state,createdAt,updatedAt,durationMinutes,title) VALUES (?,?,?,?,?,?,?,?,?)"
  ).run(`${orgId}-m1`, "me", null, meetingUrl, "finished", 10, 20, 30, "Old");

  const segment = db.query(
    "INSERT INTO segments (meetingId,id,text,receivedAt,speakerName) VALUES (?,?,?,?,?)"
  );

  segment.run(`${orgId}-m1`, "a", "First", 1, "Ann");
  segment.run(`${orgId}-m1`, "b", "Second", 2, null);
  db.query(
    "INSERT INTO extension_keys (id,userId,keyHash,label,createdAt,expiresAt) VALUES (?,?,?,?,?,?)"
  ).run(`${orgId}-k1`, "me", `${orgId}-hash`, "Chrome", 1, Date.now() + 60_000);
  db.close();
}

test("imports an old meetings.sqlite once and renames it", async () => {
  writeLegacyFile(dir, org);
  const id = `${org}-m1`;

  expect(await store.get(id)).toMatchObject({
    actorId: "me",
    createdAt: 10,
    durationMinutes: 30,
    state: "finished",
    title: "Old",
  });
  expect((await store.transcript(id)).map((s) => s.text)).toEqual([
    "First",
    "Second",
  ]);
  expect((await store.findExtensionKey(`${org}-hash`))?.userId).toBe("me");
  expect(existsSync(join(dir, "meetings.sqlite"))).toBe(false);
  expect(existsSync(join(dir, "meetings.sqlite.migrated"))).toBe(true);
  expect(
    readFileSync(join(dir, "transcripts", `meeting-${id}.txt`), "utf8")
  ).toBe("Ann: First\nSecond\n");
});

test("refuses an old meetings.sqlite of another organization", async () => {
  writeLegacyFile(dir, "someone-else");

  await expect(store.list()).rejects.toThrow(
    // oxlint-disable-next-line anti-slop/no-copy-assertions -- Postgres reports this outcome only as message text.
    "Meeting data belongs to another organization"
  );
  expect(existsSync(join(dir, "meetings.sqlite"))).toBe(true);
});
