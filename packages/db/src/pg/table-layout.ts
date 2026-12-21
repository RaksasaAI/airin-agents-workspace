import type { SqlClient } from "@airin/core/sql";

/** A column as the catalog describes it. */
export interface ColumnLayout {
  /** Default expression, or null. Identity columns have none. */
  default: string | null;
  /** Generated (computed) columns cannot be written. */
  generated: boolean;
  /** "a" (ALWAYS), "d" (BY DEFAULT) or "" (not an identity column). */
  identity: string;
  name: string;
  notNull: boolean;
  /** format_type(), e.g. "bigint", "text", "character varying(20)". */
  type: string;
}

export interface ConstraintLayout {
  /** pg_get_constraintdef(), e.g. "PRIMARY KEY (id)". */
  definition: string;
  name: string;
  /** "p" primary key, "u" unique, "c" check, "f" foreign key, "x" exclusion. */
  type: string;
}

export interface ForeignKeyLayout {
  columns: string[];
  /** confdeltype: a no action, r restrict, c cascade, n set null, d set default. */
  onDelete: string;
  parentColumns: string[];
  parentTable: string;
  table: string;
}

export interface TableLayout {
  columns: ColumnLayout[];
  constraints: ConstraintLayout[];
  /** CREATE INDEX statements for indexes that no constraint owns. */
  indexes: string[];
  name: string;
}

export interface SchemaLayout {
  foreignKeys: ForeignKeyLayout[];
  /** Tables in dependency order: a parent before every child. */
  tables: TableLayout[];
}

/** Double-quotes an identifier for SQL text. */
export function quoteIdent(name: string): string {
  return `"${name.replaceAll('"', '""')}"`;
}

export function qualifiedName(schema: string, table: string): string {
  return `${quoteIdent(schema)}.${quoteIdent(table)}`;
}

interface ColumnRow {
  column_default: string | null;
  column_name: string;
  generated: string;
  identity: string;
  not_null: boolean;
  table_name: string;
  type: string;
}

interface ConstraintRow {
  columns: string | null;
  definition: string;
  name: string;
  on_delete: string;
  parent_columns: string | null;
  parent_table: string | null;
  table_name: string;
  type: string;
}

/**
 * Reads the tables of one schema from the catalog: columns, constraints,
 * standalone indexes and foreign keys, with tables sorted parents first.
 */
export async function readSchemaLayout(
  sql: SqlClient,
  schema: string
): Promise<SchemaLayout> {
  const columns = await sql.many<ColumnRow>(
    `SELECT c.relname AS table_name, a.attname AS column_name,
            format_type(a.atttypid, a.atttypmod) AS type,
            a.attidentity::text AS identity, a.attgenerated::text AS generated,
            a.attnotnull AS not_null,
            pg_get_expr(d.adbin, d.adrelid) AS column_default
       FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0
        AND NOT a.attisdropped
       LEFT JOIN pg_attrdef d ON d.adrelid = c.oid AND d.adnum = a.attnum
      WHERE n.nspname = $1 AND c.relkind IN ('r', 'p')
      ORDER BY c.relname, a.attnum`,
    [schema]
  );

  const constraints = await sql.many<ConstraintRow>(
    `SELECT cl.relname AS table_name, con.conname AS name,
            con.contype::text AS type, con.confdeltype::text AS on_delete,
            pg_get_constraintdef(con.oid) AS definition,
            parent.relname AS parent_table,
            (SELECT json_agg(a.attname ORDER BY k.ord)
               FROM unnest(con.conkey) WITH ORDINALITY AS k(attnum, ord)
               JOIN pg_attribute a ON a.attrelid = con.conrelid
                AND a.attnum = k.attnum)::text AS columns,
            (SELECT json_agg(a.attname ORDER BY k.ord)
               FROM unnest(con.confkey) WITH ORDINALITY AS k(attnum, ord)
               JOIN pg_attribute a ON a.attrelid = con.confrelid
                AND a.attnum = k.attnum)::text AS parent_columns
       FROM pg_constraint con
       JOIN pg_class cl ON cl.oid = con.conrelid
       JOIN pg_namespace n ON n.oid = cl.relnamespace
       LEFT JOIN pg_class parent ON parent.oid = con.confrelid
      WHERE n.nspname = $1 AND cl.relkind IN ('r', 'p')
      ORDER BY cl.relname, con.conname`,
    [schema]
  );

  const indexes = await sql.many<{ definition: string; table_name: string }>(
    `SELECT t.relname AS table_name, pg_get_indexdef(i.indexrelid) AS definition
       FROM pg_index i
       JOIN pg_class t ON t.oid = i.indrelid
       JOIN pg_class ic ON ic.oid = i.indexrelid
       JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname = $1
        AND NOT EXISTS (SELECT 1 FROM pg_constraint con
                         WHERE con.conindid = i.indexrelid)
      ORDER BY t.relname, ic.relname`,
    [schema]
  );

  const tables = new Map<string, TableLayout>();

  const table = (name: string): TableLayout => {
    let layout = tables.get(name);

    if (!layout) {
      layout = { columns: [], constraints: [], indexes: [], name };
      tables.set(name, layout);
    }

    return layout;
  };

  for (const row of columns) {
    table(row.table_name).columns.push({
      default: row.identity ? null : row.column_default,
      generated: row.generated !== "",
      identity: row.identity,
      name: row.column_name,
      notNull: row.not_null,
      type: row.type,
    });
  }

  const foreignKeys: ForeignKeyLayout[] = [];

  for (const row of constraints) {
    if (!tables.has(row.table_name)) {
      continue;
    }

    table(row.table_name).constraints.push({
      definition: row.definition,
      name: row.name,
      type: row.type,
    });

    if (row.type === "f" && row.parent_table) {
      foreignKeys.push({
        // SAFETY: SQL rows match the selected columns; the driver returns them untyped.
        columns: JSON.parse(row.columns ?? "[]") as string[],
        onDelete: row.on_delete,
        // SAFETY: SQL rows match the selected columns; the driver returns them untyped.
        parentColumns: JSON.parse(row.parent_columns ?? "[]") as string[],
        parentTable: row.parent_table,
        table: row.table_name,
      });
    }
  }

  for (const row of indexes) {
    tables.get(row.table_name)?.indexes.push(row.definition);
  }

  return {
    foreignKeys,
    tables: orderByDependencies([...tables.values()], foreignKeys),
  };
}

/**
 * Parents before children, so rows can be inserted with foreign keys
 * checked. A self reference does not order anything; a cycle between
 * tables keeps the remaining tables in name order.
 */
export function orderByDependencies<T extends { name: string }>(
  tables: T[],
  foreignKeys: readonly ForeignKeyLayout[]
): T[] {
  const byName = new Map(tables.map((table) => [table.name, table]));
  const parents = new Map<string, Set<string>>();

  for (const key of foreignKeys) {
    if (key.table !== key.parentTable && byName.has(key.parentTable)) {
      const set = parents.get(key.table) ?? new Set<string>();
      set.add(key.parentTable);
      parents.set(key.table, set);
    }
  }

  const ordered: T[] = [];
  const state = new Map<string, "visiting" | "done">();

  const visit = (name: string) => {
    if (state.has(name)) {
      return;
    }

    state.set(name, "visiting");

    for (const parent of [...(parents.get(name) ?? [])].sort()) {
      visit(parent);
    }

    state.set(name, "done");
    const table = byName.get(name);

    if (table) {
      ordered.push(table);
    }
  };

  for (const name of [...byName.keys()].sort()) {
    visit(name);
  }

  return ordered;
}

/** Columns a row copy can write: every column but generated ones. */
export function writableColumns(table: TableLayout): ColumnLayout[] {
  return table.columns.filter((column) => !column.generated);
}
