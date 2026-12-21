import { createHash, randomUUID } from "node:crypto";
import {
  chmodSync,
  existsSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import type { PluginDatabase, PluginExecutionContext } from "@airin/core";
import {
  type Connection,
  normalizeUrl,
  SupermemoryClient,
  SupermemoryError,
} from "./client";

type Context = PluginExecutionContext & {
  host(request: JsonRecord): Promise<JsonValue>;
};

export type JsonValue =
  | boolean
  | null
  | number
  | string
  | JsonValue[]
  | { [key: string]: JsonValue };

export type JsonRecord = { [key: string]: JsonValue };

type Input = JsonRecord;

type Kind = "memory" | "knowledge";

type Receipt = {
  id: string;
  profile_id: string;
  kind: Kind;
  operation_key: string;
  payload_hash: string;
  upstream_id: string | null;
  custom_id: string;
  title: string;
  source: string;
  state: string;
  created_at: number;
  updated_at: number;
};

type WorkerStatus = { message?: string; state: string };

const hash = (parts: string[]) =>
  createHash("sha256").update(JSON.stringify(parts)).digest("hex");

function required(
  value: JsonValue | undefined,
  name: string,
  max = 1000
): string {
  if (!(isJsonString(value) && value.trim()) || value.length > max) {
    throw new Error(`Invalid ${name}`);
  }

  return value.trim();
}

function isJsonString(value: JsonValue | undefined): value is string {
  return value === String(value);
}

function records(value: JsonValue | undefined): JsonRecord[] {
  if (!Array.isArray(value)) {
    throw new Error("Invalid Supermemory response");
  }

  return value.filter(
    (entry): entry is JsonRecord =>
      entry instanceof Object && !Array.isArray(entry)
  );
}

function metadata(value: JsonValue | undefined): JsonRecord {
  return value instanceof Object && !Array.isArray(value) ? value : {};
}

function parseWorkerStatus(value: JsonValue): WorkerStatus {
  const record = metadata(value);
  const state = isJsonString(record.state) ? record.state : null;

  if (!state) {
    throw new Error("Invalid Supermemory worker status");
  }

  return {
    message: isJsonString(record.message) ? record.message : undefined,
    state,
  };
}

function publicReceipt(row: Receipt) {
  return {
    createdAt: row.created_at,
    id: row.id,
    source: row.source,
    state: row.state,
    title: row.title,
  };
}

function textInput(input: Input, kind: Kind) {
  const content = required(
    input.content,
    "content",
    kind === "memory" ? 10_000 : 262_144
  );

  if (
    Buffer.byteLength(content, "utf8") > 262_144 ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffd]/u.test(content) ||
    /^https?:\/\/\S+$/i.test(content)
  ) {
    throw new Error("Submit plain UTF-8 text, not a URL or binary file");
  }

  return content;
}

// Stands in for SQLite's immediate write lock: dataset setup, settings changes
// and receipt reservations run one at a time across action processes. The
// key is this plugin's own schema, so other plugins on the same Postgres
// server never wait on it.
async function lockPlugin(tx: PluginDatabase): Promise<void> {
  await tx.query(
    "SELECT pg_advisory_xact_lock(hashtextextended(current_schema(), 0))"
  );
}

export async function run(input: Input, context: Context): Promise<JsonValue> {
  if (context.actor.role !== "admin" && context.actor.role !== "member") {
    throw new Error("Member access required");
  }

  const db = context.db;

  if (!db) {
    throw new Error("Plugin database unavailable");
  }

  const externalSettingsPath = join(context.dataDir, "connection.json");
  const managed = !existsSync(externalSettingsPath);
  const workerDir = join(context.dataDir, "workers", "server");

  const settingsPath = managed
    ? join(workerDir, "connection.json")
    : externalSettingsPath;

  let worker: WorkerStatus = { state: "starting" };

  if (managed && existsSync(join(workerDir, "status.json"))) {
    const status: JsonValue = JSON.parse(
      readFileSync(join(workerDir, "status.json"), "utf8")
    );

    worker = parseWorkerStatus(status);
  }

  const action = context.actionKey;

  const namespace = await db.transaction(async (tx) => {
    await lockPlugin(tx);
    await tx.run(
      "INSERT INTO dataset VALUES (1, $1, $2) ON CONFLICT DO NOTHING",
      [randomUUID(), context.orgId]
    );

    const [row] = await tx.query<{ namespace: string; org_id: string }>(
      "SELECT * FROM dataset WHERE id = 1"
    );

    if (row!.org_id !== context.orgId) {
      throw new Error(
        "Dataset belongs to another organization; use a fresh installation and re-ingest content"
      );
    }

    return row!.namespace;
  });

  function connection(): Connection | undefined {
    if ((managed && worker.state !== "ready") || !existsSync(settingsPath)) {
      return;
    }

    chmodSync(settingsPath, 0o600);

    try {
      const value: { token?: JsonValue; url?: JsonValue } = JSON.parse(
        readFileSync(settingsPath, "utf8")
      );

      return {
        token: required(value.token, "token", 4096),
        url: normalizeUrl(value.url),
      };
    } catch {
      throw new Error("Connection settings could not be read");
    }
  }

  if (
    ["get_settings", "save_settings", "check_connection"].includes(
      action ?? ""
    ) &&
    context.actor.role !== "admin"
  ) {
    throw new Error("Admin access required");
  }

  if (action === "save_settings") {
    if (managed && existsSync(workerDir)) {
      throw new Error(
        "Supermemory automatically uses your saved OpenAI provider. Manage providers in Settings."
      );
    }

    const url = normalizeUrl(required(input.url, "server URL", 2048));

    return await db.transaction(async (tx) => {
      await lockPlugin(tx);
      const old = connection();

      if (
        old?.url !== url &&
        (await tx.query("SELECT id FROM receipts LIMIT 1")).length > 0
      ) {
        throw new Error("Cannot change servers after saving content");
      }

      const token = input.token
        ? required(input.token, "token", 4096)
        : old?.url === url
          ? old.token
          : undefined;

      if (!token || /\s/.test(token)) {
        throw new Error("A replacement token is required");
      }

      const temporary = `${externalSettingsPath}.${randomUUID()}.tmp`;
      writeFileSync(temporary, JSON.stringify({ token, url }), {
        flag: "wx",
        mode: 0o600,
      });
      renameSync(temporary, externalSettingsPath);

      return { configured: true, url };
    });
  }

  const config = connection();

  if (action === "get_settings") {
    if (managed && existsSync(workerDir)) {
      return { configured: !!config, managed: true, worker };
    }

    return { configured: !!config, url: config?.url ?? "" };
  }

  if (action === "profiles") {
    const result = {
      canConfigure: context.actor.role === "admin" && !managed,
      configured: !!config,
      managed,
      profiles: await context.host({ op: "profiles" }),
    };

    if (managed) {
      return { ...result, worker };
    }

    return result;
  }

  if (!config) {
    throw new Error(
      managed
        ? worker.message ||
            "Supermemory is starting. Check its status in Workers."
        : "Ask an admin to connect Supermemory in plugin settings"
    );
  }

  let client = new SupermemoryClient(config);

  if (action === "check_connection") {
    await client.request("POST", "/v3/documents/list", {
      containerTags: [
        `airin_${hash([namespace, context.orgId, "connection-check"])}`,
      ],
      limit: 1,
    });

    return { connected: true };
  }

  const profileId = context.profileId ?? required(input.agentId, "agent");

  if (
    context.profileId &&
    input.agentId !== undefined &&
    input.agentId !== context.profileId
  ) {
    throw new Error("Agent conflicts with tool context");
  }

  const profiles = records(await context.host({ op: "profiles" }));

  if (
    !profiles.some(
      (profile) => isJsonString(profile.id) && profile.id === profileId
    )
  ) {
    throw new Error("Agent unavailable");
  }

  const kind: Kind = [
    "remember",
    "search_memory",
    "list_memories",
    "forget_memory",
  ].includes(action ?? "")
    ? "memory"
    : "knowledge";

  const tag = `airin_${hash([namespace, context.orgId, profileId, kind])}`;

  async function rowById(id: string, sql = db!): Promise<Receipt> {
    const [row] = await sql.query<Receipt>(
      "SELECT * FROM receipts WHERE id = $1 AND profile_id = $2 AND kind = $3",
      [id, profileId, kind]
    );

    if (!row) {
      throw new Error("Item not found for this agent");
    }

    return row;
  }

  async function update(
    row: Receipt,
    state: string,
    upstreamId = row.upstream_id
  ): Promise<Receipt> {
    // A read or a late creation response must never undo a concurrent deletion.
    await db!.run(
      "UPDATE receipts SET state = CASE WHEN state IN ('deleting','deleted','forgotten') THEN state ELSE $1::text END, upstream_id = COALESCE($2::text, upstream_id), updated_at = $3 WHERE id = $4",
      [state, upstreamId, Date.now(), row.id]
    );

    return rowById(row.id);
  }

  const ownsMemory = (entry: JsonRecord, row: Receipt) =>
    entry.id === row.upstream_id &&
    metadata(entry.metadata).airinContainer === tag &&
    metadata(entry.metadata).airinOperation === row.custom_id;

  async function memoryPage(row: Receipt) {
    const response = await client.request("POST", "/v4/memories/list", {
      containerTags: [tag],
      filters: { AND: [{ key: "airinOperation", value: row.custom_id }] },
      limit: 20,
    });

    return records(response.memoryEntries);
  }

  async function ownedDocument(row: Receipt) {
    let upstreamId = row.upstream_id;

    if (!upstreamId) {
      const listed = await client.request("POST", "/v3/documents/list", {
        containerTags: [tag],
        filters: { AND: [{ key: "airinOperation", value: row.custom_id }] },
        limit: 2,
      });

      const matches = records(listed.memories);

      if (matches.length !== 1) {
        throw new SupermemoryError(404, "Document outcome unresolved");
      }

      upstreamId = required(matches[0]!.id, "document ID");
    }

    const document = await client.request(
      "GET",
      `/v3/documents/${encodeURIComponent(upstreamId)}`
    );

    if (
      !(
        Array.isArray(document.containerTags) &&
        document.containerTags.includes(tag)
      ) ||
      document.customId !== row.custom_id ||
      (row.upstream_id && document.id !== row.upstream_id)
    ) {
      throw new Error("Supermemory document ownership could not be verified");
    }

    return document;
  }

  async function refresh(
    row: Receipt
  ): Promise<Receipt & { content?: string }> {
    if (
      row.state === "deleted" ||
      (row.state === "submitting" && Date.now() - row.updated_at < 30_000)
    ) {
      return row;
    }

    if (kind === "knowledge") {
      try {
        const document = await ownedDocument(row);

        return {
          content: isJsonString(document.content)
            ? document.content
            : undefined,
          ...(await update(
            row,
            document.status === "done"
              ? "ready"
              : document.status === "failed"
                ? "failed"
                : "pending",
            required(document.id, "document ID")
          )),
        };
      } catch (error) {
        if (error instanceof SupermemoryError && error.status === 404) {
          return update(row, "unknown");
        }

        throw error;
      }
    }

    if (!["unknown", "submitting"].includes(row.state)) {
      return row;
    }

    const matches = (await memoryPage(row)).filter(
      (entry) =>
        metadata(entry.metadata).airinContainer === tag &&
        metadata(entry.metadata).airinOperation === row.custom_id
    );

    if (matches.length !== 1) {
      return update(row, "unknown");
    }

    return update(
      row,
      matches[0]!.isForgotten ? "forgotten" : "ready",
      required(matches[0]!.id, "memory ID")
    );
  }

  if (action === "remember" || action === "add_document") {
    const content = textInput(input, kind);

    const title =
      kind === "memory" ? content : required(input.title, "title", 200);

    const source =
      input.source === undefined ? "" : required(input.source, "source", 2048);

    const operationKey = required(input.submissionKey, "submission key", 100);
    const payloadHash = hash([content, title, source]);

    const reserved = await db.transaction(async (tx) => {
      await lockPlugin(tx);
      // Snapshot settings under the same process-shared lock as receipt reservation.
      const snapshot = connection();

      if (!snapshot) {
        throw new Error("Connection unavailable");
      }

      const [previous] = await tx.query<Receipt>(
        "SELECT * FROM receipts WHERE profile_id = $1 AND kind = $2 AND operation_key = $3",
        [profileId, kind, operationKey]
      );

      if (previous) {
        if (previous.payload_hash !== payloadHash) {
          throw new Error("Submission key already used for different content");
        }

        return { created: false, row: previous, snapshot };
      }

      const id = randomUUID();
      await tx.run(
        "INSERT INTO receipts VALUES ($1, $2, $3, $4, $5, NULL, $6, $7, $8, 'submitting', $9, $10)",
        [
          id,
          profileId,
          kind,
          operationKey,
          payloadHash,
          `nk_${hash([tag, operationKey])}`,
          title,
          source,
          Date.now(),
          Date.now(),
        ]
      );

      return { created: true, row: await rowById(id, tx), snapshot };
    });

    client = new SupermemoryClient(reserved.snapshot);

    if (!reserved.created) {
      return publicReceipt(await refresh(reserved.row));
    }

    const row = reserved.row;

    const meta = {
      airinContainer: tag,
      airinOperation: row.custom_id,
      source,
      title,
    };

    try {
      const response = await client.request(
        "POST",
        kind === "memory" ? "/v4/memories" : "/v3/documents",
        kind === "memory"
          ? {
              containerTag: tag,
              memories: [{ content, isStatic: false, metadata: meta }],
            }
          : {
              containerTag: tag,
              content,
              customId: row.custom_id,
              metadata: meta,
              taskType: "superrag",
            }
      );

      const id =
        kind === "memory" ? records(response.memories)[0]?.id : response.id;

      return publicReceipt(
        await update(
          row,
          kind === "memory" ? "ready" : "pending",
          required(id, "upstream ID")
        )
      );
    } catch {
      return {
        ...publicReceipt(await update(row, "unknown")),
        message:
          "Outcome unknown. Retry this submission key to reconcile; do not automatically save with a new key.",
      };
    }
  }

  if (action === "list_memories" || action === "list_documents") {
    if (action === "list_memories" && input.id !== undefined) {
      return {
        items: [
          publicReceipt(
            await refresh(await rowById(required(input.id, "item ID", 100)))
          ),
        ],
      };
    }

    const page = input.page === undefined ? 1 : Number(input.page);

    if (!Number.isInteger(page) || page < 1 || page > 100_000) {
      throw new Error("Invalid page");
    }

    const rows = await db.query<Receipt>(
      "SELECT * FROM receipts WHERE profile_id = $1 AND kind = $2 AND state NOT IN ('deleted','forgotten') ORDER BY created_at DESC, id LIMIT 21 OFFSET $3",
      [profileId, kind, (page - 1) * 20]
    );

    const items = [];

    // Refresh individually from the UI to keep each invocation bounded to one upstream request.
    for (const row of rows.slice(0, 20)) {
      items.push(
        publicReceipt(
          row.state === "submitting" && Date.now() - row.updated_at >= 30_000
            ? await update(row, "unknown")
            : row
        )
      );
    }

    return { hasMore: rows.length > 20, items, page };
  }

  if (action === "get_document") {
    const row = await rowById(required(input.id, "item ID", 100));
    const refreshed = await refresh(row);

    return {
      ...publicReceipt(refreshed),
      content: refreshed.content ?? null,
    };
  }

  if (action === "search_memory" || action === "search_knowledge") {
    const query = required(input.query, "query", 4000);
    const limit = input.limit === undefined ? 10 : Number(input.limit);

    if (!Number.isInteger(limit) || limit < 1 || limit > 20) {
      throw new Error("Limit must be 1–20");
    }

    const response = await client.request(
      "POST",
      kind === "memory" ? "/v4/search" : "/v3/search",
      kind === "memory"
        ? {
            containerTag: tag,
            include: { forgottenMemories: false },
            limit,
            q: query,
            searchMode: "memories",
          }
        : { containerTags: [tag], limit, q: query }
    );

    const items = [];

    for (const entry of records(response.results).slice(0, limit)) {
      const remoteId = kind === "memory" ? entry.id : entry.documentId;

      if (!isJsonString(remoteId)) {
        continue;
      }

      const [row] = await db.query<Receipt>(
        "SELECT * FROM receipts WHERE profile_id = $1 AND kind = $2 AND upstream_id = $3 AND state IN ('ready','pending')",
        [profileId, kind, remoteId]
      );

      if (!row) {
        continue;
      }

      if (kind === "memory") {
        if (
          !ownsMemory(entry, row) ||
          entry.isForgotten === true ||
          !isJsonString(entry.memory)
        ) {
          continue;
        }

        items.push({
          ...publicReceipt(row),
          excerpt: entry.memory.slice(0, 10_000),
        });
      } else {
        // The search hit must carry the metadata written with this owned receipt.
        if (
          metadata(entry.metadata).airinContainer !== tag ||
          metadata(entry.metadata).airinOperation !== row.custom_id
        ) {
          continue;
        }

        const excerpt = records(entry.chunks)
          .flatMap((chunk) =>
            chunk.isRelevant !== false && isJsonString(chunk.content)
              ? [chunk.content]
              : []
          )
          .join("\n")
          .slice(0, 16_000);

        if (excerpt) {
          items.push({ ...publicReceipt(row), excerpt });
        }
      }
    }

    return { items };
  }

  if (action === "forget_memory" || action === "delete_document") {
    let row = await rowById(required(input.id, "item ID", 100));

    if (["deleted", "forgotten"].includes(row.state)) {
      return publicReceipt(row);
    }

    if (!row.upstream_id) {
      row = await refresh(row);
    }

    if (!row.upstream_id) {
      throw new Error(
        "Save outcome is unresolved; reconcile the original submission before deleting"
      );
    }

    await db.run(
      "UPDATE receipts SET state = 'deleting', updated_at = $1 WHERE id = $2 AND state NOT IN ('deleted','forgotten')",
      [Date.now(), row.id]
    );

    try {
      if (kind === "memory") {
        const entries = await memoryPage(row);
        const entry = entries.find((candidate) => ownsMemory(candidate, row));

        if (!entry) {
          throw new Error(
            "Memory ownership could not be verified in the current page"
          );
        }

        if (!entry.isForgotten) {
          await client.request("DELETE", "/v4/memories", {
            containerTag: tag,
            id: row.upstream_id,
          });
        }
      } else {
        try {
          await ownedDocument(row);
          await client.request(
            "DELETE",
            `/v3/documents/${encodeURIComponent(row.upstream_id)}`
          );
        } catch (error) {
          if (!(error instanceof SupermemoryError && error.status === 404)) {
            throw error;
          }
        }
      }

      await db.run(
        "UPDATE receipts SET state = $1, updated_at = $2 WHERE id = $3",
        [kind === "memory" ? "forgotten" : "deleted", Date.now(), row.id]
      );

      return publicReceipt(await rowById(row.id));
    } catch {
      return {
        ...publicReceipt(await rowById(row.id)),
        message:
          "Excluded from plugin search. Remote removal is pending; retry this item.",
      };
    }
  }

  throw new Error("Unknown Supermemory action");
}
