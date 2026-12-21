# Skills, database, and workers

Skills: declare `skills: [{key:"use-greeting",directory:"skills/use-greeting"}]` and include that directory's SKILL.md with name and description.

## Database

Each installed plugin gets its own private Postgres schema. Its SQL cannot see other plugins or Airin's own tables.

Migrations: declare ordered immutable files, for example `database: {migrations:[{id:"001",path:"migrations/001.sql"}]}`. Never edit a released migration; add a new one. Write Postgres SQL. On enable or update, all pending migrations run in one transaction, so a failure leaves the old schema; never write `BEGIN`, `COMMIT`, or `ROLLBACK` in a migration.

Column types: `TEXT`; `BIGINT` for integers, counts, and millisecond timestamps; `DOUBLE PRECISION`; `BYTEA`; ISO dates as `TEXT`. Store JSON as `TEXT` (`JSON.stringify` / `JSON.parse`) unless you need jsonb operators; to insert a JSON string into a `JSONB` column write `$1::text::jsonb`.

Actions get `context.db` when the manifest declares migrations:

- `await context.db.query(sql, params)` returns the rows.
- `await context.db.run(sql, params)` returns the number of rows changed.
- `await context.db.exec(sql)` runs statements without parameters.
- `await context.db.transaction(async (tx) => { … })` commits when the callback resolves and rolls back when it throws; use `tx`, not `context.db`, inside it.
- Migrations and `context.db` calls must not contain `BEGIN`/`COMMIT`/`ROLLBACK`/`SAVEPOINT`. A failed query's error has `code` (Postgres SQLSTATE, `23505` = unique violation).

Use `$1, $2` placeholders. Upsert with `INSERT … ON CONFLICT (id) DO UPDATE SET …`. Use `RETURNING *` to read back what a write changed; there is no last-insert id. Match text case-insensitively with `ILIKE`. Postgres sorts NULLs last in ascending order; add `NULLS FIRST` when needed.

Plugins written for older Airin versions break: SQLite migrations do not run on Postgres, and `context.databasePath` and `bun:sqlite` are gone. Rewrite the migrations in Postgres SQL and the actions to use `context.db`.

## Workers

Declare up to eight bundled JS entries, for example `workers:[{key:"indexer",name:"Indexer",entry:"workers/indexer.js"}]`. Put the source in `src/indexer.js`; `build-plugin.mjs` bundles it to the entry path. Workers start on enable. They do not get `context.db`: store data in AIRIN_PLUGIN_DATA_DIR or AIRIN_WORKER_DATA_DIR, or call an action. Handle termination with cleanup. Optional useHostLlm supplies an owner-only provider configuration.
