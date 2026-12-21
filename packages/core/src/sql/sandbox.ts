import { createHash } from "node:crypto";
import type { SqlClient } from "./client";

/**
 * A sandbox is a private Postgres schema for SQL that Airin does not write
 * itself: plugin actions and the agent `sqlite` tool. Each one lives in the
 * schema `airin_sbx_<hash>` and, on a Postgres server, is reached through its
 * own login role that owns only that schema.
 *
 * - `plugin`: one per installed plugin in an org (`<orgId>/<pluginId>`).
 * - `org`: the agent SQL tool's workspace for an org (`<orgId>`).
 * - `profile`: reserved for per-agent workspaces (`<profileId>`).
 */
export type SandboxKind = "org" | "plugin" | "profile";

export interface OpenSandboxOptions {
  /**
   * SQLite file written by the pre-Postgres version of this sandbox. When it
   * exists, its tables are copied in and it is renamed to `.migrated`.
   */
  legacySqlitePath?: string;
}

export interface SandboxProvider {
  close(): Promise<void>;
  /** Deletes the sandbox, its data, and its role. Safe when it is absent. */
  dropSandbox(kind: SandboxKind, id: string): Promise<void>;
  /** True when the sandbox has been provisioned (or restored). */
  hasSandbox(kind: SandboxKind, id: string): Promise<boolean>;
  /** Provisions on first use; idempotent, so a restored schema just works. */
  openSandbox(
    kind: SandboxKind,
    id: string,
    options?: OpenSandboxOptions
  ): Promise<SqlClient>;
}

/** Prefix every sandbox schema carries; exports copy every schema with it. */
export const SANDBOX_SCHEMA_PREFIX = "airin_sbx_";

/** Stable schema name for a sandbox: the same kind and id always map here. */
export function sandboxSchemaName(kind: SandboxKind, id: string): string {
  const digest = createHash("sha256")
    .update(`${kind}\u0000${id}`)
    .digest("hex")
    .slice(0, 20);

  return `${SANDBOX_SCHEMA_PREFIX}${digest}`;
}

let provider: SandboxProvider | undefined;

/**
 * Core cannot import @airin/db (db depends on core), so the server registers
 * the provider at startup, next to setSharedSqlClient(). Tests register their
 * own.
 */
export function setSandboxProvider(next: SandboxProvider | undefined): void {
  provider = next;
}

export function getSandboxProvider(): SandboxProvider {
  if (!provider) {
    throw new Error(
      "No SQL sandbox provider: call setSandboxProvider() at startup first."
    );
  }

  return provider;
}

export function hasSandboxProvider(): boolean {
  return provider !== undefined;
}
