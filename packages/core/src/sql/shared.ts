import type { SqlClient } from "./client";

let shared: SqlClient | undefined;

/**
 * The server's database client, for code in packages that cannot take it as
 * an argument (tools, plugin hosts). The server sets it once at startup;
 * tests set their own in-memory client.
 */
export function setSharedSqlClient(client: SqlClient | undefined): void {
  shared = client;
}

export function getSharedSqlClient(): SqlClient {
  if (!shared) {
    throw new Error(
      "No database client: call setSharedSqlClient() at startup first."
    );
  }

  return shared;
}

export function hasSharedSqlClient(): boolean {
  return shared !== undefined;
}
