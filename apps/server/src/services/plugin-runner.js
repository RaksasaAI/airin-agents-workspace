import { pathToFileURL } from "node:url";

const modulePath = process.argv[2];

if (!modulePath) {
  console.error("Missing plugin module path");
  process.exit(1);
}

let envelope;

try {
  envelope = JSON.parse((await Bun.stdin.text()) || "{}");
} catch {
  console.error("Malformed plugin envelope");
  process.exit(1);
}

if (
  envelope === null ||
  !(envelope instanceof Object) ||
  !("input" in envelope) ||
  !("context" in envelope)
) {
  console.error("Plugin runner requires a { input, context } envelope");
  process.exit(1);
}

const { input, context } = envelope;

const hasDatabase = envelope.database === true;

const pending = new Map();

// Host failures keep their 500 path even when the action rethrows them.
const hostErrors = new WeakSet();

const hostError = (message) => {
  const error = new Error(message);
  hostErrors.add(error);

  return error;
};

// context.db: every call goes to the host, which runs it in this plugin's
// own Postgres schema (plugin-db-bridge.ts holds the other half).
const BYTES_TAG = "__airinSqlBytes";

const BIGINT_TAG = "__airinSqlBigint";

const dbPending = new Map();

const encodeParam = (value) => {
  if (value === undefined) {
    return null;
  }

  if (value instanceof Uint8Array) {
    return { [BYTES_TAG]: Buffer.from(value).toString("base64") };
  }

  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Database driver and JSON values are untyped; this narrows them at the SQL boundary.
  if (typeof value === "bigint") {
    return { [BIGINT_TAG]: value.toString() };
  }

  return value;
};

const decodeValue = (value) => {
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Database driver and JSON values are untyped; this narrows them at the SQL boundary.
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const keys = Object.keys(value);

    if (keys.length === 1 && keys[0] === BYTES_TAG) {
      return new Uint8Array(Buffer.from(value[BYTES_TAG], "base64"));
    }

    if (keys.length === 1 && keys[0] === BIGINT_TAG) {
      return BigInt(value[BIGINT_TAG]);
    }
  }

  return value;
};

const decodeRow = (row) =>
  Object.fromEntries(
    Object.entries(row).map(([key, value]) => [key, decodeValue(value)])
  );

const dbCall = (request) =>
  new Promise((resolve, reject) => {
    if (!process.send) {
      reject(new Error("Plugin database is unavailable."));

      return;
    }

    const id = crypto.randomUUID();
    dbPending.set(id, { reject, resolve });
    process.send({ id, request, type: "airin-db-request" }, (error) => {
      if (error) {
        dbPending.delete(id);
        reject(error);
      }
    });
  });

const createDb = (tx) => ({
  async exec(sql) {
    await dbCall({ op: "exec", sql, tx });
  },
  async query(sql, params = []) {
    const rows = await dbCall({
      op: "query",
      params: params.map(encodeParam),
      sql,
      tx,
    });

    return rows.map(decodeRow);
  },
  run(sql, params = []) {
    return dbCall({ op: "run", params: params.map(encodeParam), sql, tx });
  },
  async transaction(fn) {
    const child = await dbCall({ op: "begin", tx });
    let result;

    try {
      result = await fn(createDb(child));
    } catch (error) {
      await dbCall({ op: "rollback", tx: child }).catch(() => undefined);
      throw error;
    }

    await dbCall({ op: "commit", tx: child });

    return result;
  },
});

if (hasDatabase) {
  context.db = createDb(undefined);
}

process.on("message", (message) => {
  if (message?.type === "airin-db-result") {
    const call = dbPending.get(message.id);

    if (call) {
      dbPending.delete(message.id);

      if (message.error) {
        // SQL errors are plugin errors: plain Error with the SQLSTATE code.
        call.reject(
          Object.assign(new Error(message.error.message), {
            code: message.error.code,
          })
        );
      } else {
        call.resolve(message.result);
      }
    }

    return;
  }

  if (message?.type !== "airin-host-result") {
    return;
  }

  const call = pending.get(message.id);

  if (!call) {
    return;
  }

  pending.delete(message.id);

  if (message.error) {
    call.reject(hostError(message.error));
  } else {
    call.resolve(message.result);
  }
});

context.host = (request) =>
  new Promise((resolve, reject) => {
    if (!process.send) {
      reject(hostError("Plugin host capabilities are unavailable."));

      return;
    }

    const id = crypto.randomUUID();
    pending.set(id, { reject, resolve });
    process.send({ id, request, type: "airin-host-request" }, (error) => {
      if (error) {
        pending.delete(id);
        hostErrors.add(error);
        reject(error);
      }
    });
  });

const mod = await import(pathToFileURL(modulePath).href);

const run = mod.run ?? mod.default?.run;

if (!(run instanceof Function)) {
  console.error("Plugin module must export a run(input, context) function.");
  process.exit(1);
}

try {
  let output;

  try {
    output = { ok: true, result: await run(input, context) };
  } catch (error) {
    if (!(error instanceof Error) || hostErrors.has(error)) {
      throw error;
    }

    // Only the message crosses the boundary; the stack stays in the child.
    output = { error: error.message, ok: false };
  }

  process.stdout.write(JSON.stringify(output));
} finally {
  if (process.connected) {
    process.disconnect();
  }
}
