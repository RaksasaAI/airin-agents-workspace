import type { PluginDatabase } from "./plugins";
import type { SqlClient } from "./sql/client";

/** Adapts a SqlClient to the `context.db` shape plugin actions receive. */
export function pluginDatabaseFromSqlClient(client: SqlClient): PluginDatabase {
  return {
    exec: (sql) => client.exec(sql),
    query: (sql, params) => client.many(sql, params),
    run: (sql, params) => client.run(sql, params),
    transaction: (fn) =>
      client.transaction((tx) => fn(pluginDatabaseFromSqlClient(tx))),
  };
}
