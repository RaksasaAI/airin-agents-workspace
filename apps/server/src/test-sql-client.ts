import { afterEach, beforeEach } from "bun:test";
import { setSharedSqlClient } from "@airin/core/sql";
import { createInMemoryDatabase } from "@airin/db";

/**
 * Gives every test a fresh migrated in-memory database (foreign keys on, as
 * in production) as the shared SQL client, for stores that read it through
 * getSharedSqlClient().
 */
export function setupTestSqlClient(): {
  current: () => ReturnType<typeof createInMemoryDatabase>;
} {
  let database: ReturnType<typeof createInMemoryDatabase> | undefined;

  beforeEach(() => {
    database = createInMemoryDatabase({ foreignKeys: true });
    setSharedSqlClient(database.sql);
  });

  afterEach(async () => {
    setSharedSqlClient(undefined);
    await database?.close();
    database = undefined;
  });

  // oxlint-disable-next-line anti-slop/no-known-value-widening -- The explicit type names the shape this helper exposes.
  return {
    current: () => {
      if (!database) {
        throw new Error("No test database outside a test.");
      }

      return database;
    },
  };
}
