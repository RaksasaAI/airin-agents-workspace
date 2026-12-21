import { createHash, randomBytes } from "node:crypto";
import { decryptCredential, encryptCredential } from "@airin/core";
import {
  createSqlClient,
  type SandboxKind,
  type SqlClient,
  type SqlConnection,
} from "@airin/core/sql";
import { bunSqlDriver } from "./drivers";
import { quoteIdent } from "./sandbox-client";

/**
 * Sandboxes on a Postgres server. Each one gets:
 * - a LOGIN role (no superuser, createdb, createrole, replication or RLS
 *   bypass; a connection limit; statement and idle timeouts) that is a member
 *   of nothing, so SET ROLE / RESET ROLE lead nowhere but back to itself;
 * - a schema it owns, set as its search_path; PUBLIC has no rights on it;
 * - its own Bun.SQL pool that logs in as that role. The app never switches
 *   role on its own connections (RESET ROLE would undo that).
 *
 * The app's database user needs CREATEROLE (and CREATE on the database). It
 * is granted membership in every sandbox role so it can manage, export and
 * drop the schemas; the sandbox roles get nothing back.
 */

const CONNECTION_LIMIT = 4;

const POOL_MAX = 2;

const STATEMENT_TIMEOUT = "30s";

const IDLE_IN_TRANSACTION_TIMEOUT = "60s";

const PASSWORD = /^[A-Za-z0-9_-]+$/;

const credentialScope = (schema: string) => `sql-sandbox:${schema}`;

function roleNameFor(database: string, schema: string): string {
  const digest = createHash("sha256")
    .update(`${database}\u0000${schema}`)
    .digest("hex")
    .slice(0, 20);

  return `airin_sbr_${digest}`;
}

function literal(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

async function sandboxPassword(
  admin: SqlClient,
  schema: string,
  encrypted: string | null
): Promise<string> {
  if (encrypted) {
    try {
      // A database restored on another server carries a password sealed with
      // that server's key: fall through and issue a new one.
      return await decryptCredential(credentialScope(schema), encrypted);
    } catch {
      // New password below.
    }
  }

  const password = randomBytes(24).toString("base64url");
  await admin.run(
    "UPDATE sql_sandboxes SET password_encrypted = $2, updated_at = $3 WHERE schema_name = $1",
    [
      schema,
      await encryptCredential(credentialScope(schema), password),
      new Date().toISOString(),
    ]
  );

  return password;
}

/** Gives objects of a restored schema back to the sandbox role. */
async function reassignSchemaObjects(
  tx: SqlClient,
  schema: string,
  role: string
): Promise<void> {
  const relations = await tx.many<{ kind: string; name: string }>(
    `SELECT c.relname AS name, c.relkind::text AS kind
       FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = $1 AND c.relkind IN ('r', 'p', 'v', 'm', 'S', 'f')
        AND pg_get_userbyid(c.relowner) <> $2
        AND NOT (c.relkind = 'S' AND EXISTS (
          SELECT 1 FROM pg_depend d
           WHERE d.objid = c.oid AND d.deptype IN ('a', 'i')))`,
    [schema, role]
  );

  for (const relation of relations) {
    await tx.exec(
      `ALTER TABLE ${quoteIdent(schema)}.${quoteIdent(relation.name)} OWNER TO ${quoteIdent(role)}`
    );
  }

  const routines = await tx.many<{ signature: string }>(
    `SELECT p.oid::regprocedure::text AS signature
       FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = $1 AND pg_get_userbyid(p.proowner) <> $2`,
    [schema, role]
  );

  for (const routine of routines) {
    await tx.exec(
      `ALTER ROUTINE ${routine.signature} OWNER TO ${quoteIdent(role)}`
    );
  }

  const types = await tx.many<{ name: string }>(
    `SELECT t.typname AS name
       FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
      WHERE n.nspname = $1 AND t.typtype IN ('e', 'd', 'r', 'm')
        AND pg_get_userbyid(t.typowner) <> $2`,
    [schema, role]
  );

  for (const type of types) {
    await tx.exec(
      `ALTER TYPE ${quoteIdent(schema)}.${quoteIdent(type.name)} OWNER TO ${quoteIdent(role)}`
    );
  }
}

/**
 * Makes the main schema unreachable for sandbox roles: no table or sequence
 * there is readable by PUBLIC, and a sandbox role that could still create
 * objects in `public` (PUBLIC kept CREATE before Postgres 15) is refused.
 */
async function lockMainSchemas(tx: SqlClient, role: string): Promise<void> {
  const schemas = await tx.many<{ name: string }>(
    "SELECT DISTINCT unnest(ARRAY[current_schema()::text, 'public']) AS name"
  );

  for (const { name } of schemas) {
    const exists = await tx.one(
      "SELECT 1 FROM pg_namespace WHERE nspname = $1",
      [name]
    );

    if (!exists) {
      continue;
    }

    const quoted = quoteIdent(name);
    await tx.exec(
      `REVOKE ALL ON ALL TABLES IN SCHEMA ${quoted} FROM PUBLIC;
       REVOKE ALL ON ALL SEQUENCES IN SCHEMA ${quoted} FROM PUBLIC;
       REVOKE ALL ON SCHEMA ${quoted} FROM ${quoteIdent(role)}`
    );

    const open = await tx.one<{ creatable: boolean; readable: boolean }>(
      `SELECT has_schema_privilege($1, $2, 'CREATE') AS creatable,
              EXISTS (
                SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                 WHERE n.nspname = $2 AND c.relkind IN ('r', 'p', 'v', 'm')
                   AND has_table_privilege($1, c.oid, 'SELECT')) AS readable`,
      [role, name]
    );

    if (open?.creatable || open?.readable) {
      throw new Error(
        `SQL sandbox role can still ${open.creatable ? "create objects in" : "read tables of"} schema "${name}". Run REVOKE CREATE ON SCHEMA ${name} FROM PUBLIC (Postgres < 15) and revoke PUBLIC grants on its tables.`
      );
    }
  }
}

export interface PostgresSandboxLogin {
  password: string;
  role: string;
}

/** Creates or repairs the sandbox's role and schema. Idempotent. */
export async function provisionPostgresSandbox(
  admin: SqlClient,
  kind: SandboxKind,
  id: string,
  schema: string
): Promise<PostgresSandboxLogin> {
  return await admin.transaction(async (tx) => {
    await tx.one("SELECT pg_advisory_xact_lock(hashtext($1))", [schema]);
    const now = new Date().toISOString();

    const database =
      (await tx.one<{ name: string }>("SELECT current_database() AS name"))
        ?.name ?? "";

    const role = roleNameFor(database, schema);
    await tx.run(
      `INSERT INTO sql_sandboxes (schema_name, kind, owner_id, role_name, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $5)
       ON CONFLICT (schema_name) DO UPDATE SET role_name = EXCLUDED.role_name`,
      [schema, kind, id, role, now]
    );

    const row = await tx.one<{ password: string | null }>(
      "SELECT password_encrypted AS password FROM sql_sandboxes WHERE schema_name = $1",
      [schema]
    );

    const password = await sandboxPassword(tx, schema, row?.password ?? null);

    if (!PASSWORD.test(password)) {
      throw new Error("Stored SQL sandbox password has an unexpected format.");
    }

    const quotedRole = quoteIdent(role);
    const quotedSchema = quoteIdent(schema);
    const attributes = `LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS NOINHERIT CONNECTION LIMIT ${CONNECTION_LIMIT} PASSWORD ${literal(password)}`;

    const roleExists = await tx.one(
      "SELECT 1 FROM pg_roles WHERE rolname = $1",
      [role]
    );

    await tx.exec(
      roleExists
        ? `ALTER ROLE ${quotedRole} WITH ${attributes}`
        : `CREATE ROLE ${quotedRole} WITH ${attributes}`
    );
    // Membership runs one way: the app may act as the sandbox, never back.
    await tx.exec(`GRANT ${quotedRole} TO CURRENT_USER`);

    const schemaExists = await tx.one(
      "SELECT 1 FROM pg_namespace WHERE nspname = $1",
      [schema]
    );

    if (schemaExists) {
      await tx.exec(`ALTER SCHEMA ${quotedSchema} OWNER TO ${quotedRole}`);
      await reassignSchemaObjects(tx, schema, role);
    } else {
      await tx.exec(
        `CREATE SCHEMA ${quotedSchema} AUTHORIZATION ${quotedRole}`
      );
    }

    await tx.exec(
      `REVOKE ALL ON SCHEMA ${quotedSchema} FROM PUBLIC;
       ALTER ROLE ${quotedRole} SET search_path TO ${quotedSchema};
       ALTER ROLE ${quotedRole} SET statement_timeout TO ${literal(STATEMENT_TIMEOUT)};
       ALTER ROLE ${quotedRole} SET idle_in_transaction_session_timeout TO ${literal(IDLE_IN_TRANSACTION_TIMEOUT)}`
    );
    await lockMainSchemas(tx, role);

    return { password, role };
  });
}

/** A pool that logs in as the sandbox role, on the app's server and database. */
export function openPostgresSandboxPool(
  databaseUrl: string,
  login: PostgresSandboxLogin
): SqlConnection {
  const url = new URL(databaseUrl.trim());
  url.username = encodeURIComponent(login.role);
  url.password = encodeURIComponent(login.password);

  const sql = new Bun.SQL({
    bigint: true,
    idleTimeout: 30,
    max: POOL_MAX,
    url: url.toString(),
  });

  return {
    ...createSqlClient(bunSqlDriver(sql)),
    close: () => sql.close(),
    kind: "postgres",
  };
}

export async function dropPostgresSandbox(
  admin: SqlClient,
  schema: string
): Promise<void> {
  await admin.transaction(async (tx) => {
    await tx.one("SELECT pg_advisory_xact_lock(hashtext($1))", [schema]);

    const row = await tx.one<{ role: string | null }>(
      "SELECT role_name AS role FROM sql_sandboxes WHERE schema_name = $1",
      [schema]
    );

    await tx.exec(`DROP SCHEMA IF EXISTS ${quoteIdent(schema)} CASCADE`);

    if (
      row?.role &&
      (await tx.one("SELECT 1 FROM pg_roles WHERE rolname = $1", [row.role]))
    ) {
      await tx.exec(
        `DROP OWNED BY ${quoteIdent(row.role)}; DROP ROLE ${quoteIdent(row.role)}`
      );
    }

    await tx.run("DELETE FROM sql_sandboxes WHERE schema_name = $1", [schema]);
  });
}
