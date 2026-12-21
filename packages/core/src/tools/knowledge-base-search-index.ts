import { rm } from "node:fs/promises";
import { join } from "node:path";
import type { SqlClient } from "../sql/client";

/**
 * Lexical index behind `knowledge_base_search`: Postgres full-text search over
 * the extracted knowledge base files, kept per canonical profile knowledge base
 * directory. It replaced a per-profile FTS5 file (`.kb-search.sqlite`) and is a
 * cache: every row can be rebuilt from the files on disk.
 */

/**
 * Same Snowball English stemmer as `english`, without its stop words, so it
 * behaves like the FTS5 `porter unicode61` tokenizer it replaced (migration
 * 0004_kb_search).
 */
const TS_CONFIG = "kb_english";

const LEGACY_INDEX_FILES = [
  ".kb-search.sqlite",
  ".kb-search.sqlite-wal",
  ".kb-search.sqlite-shm",
];

const legacyIndexChecked = new Set<string>();

/** Best effort, once per root and process: the old FTS5 index file is unused. */
export async function removeLegacyIndexFile(root: string): Promise<void> {
  if (legacyIndexChecked.has(root)) {
    return;
  }

  legacyIndexChecked.add(root);

  await Promise.all(
    LEGACY_INDEX_FILES.map((file) =>
      rm(join(root, file), { force: true }).catch(() => undefined)
    )
  );
}

/**
 * Text as FTS5 `unicode61` tokenized it: diacritics removed and every run of
 * characters that is not a letter or digit turned into one space, so `gpt-4`
 * and `3.14.0` index as separate words instead of the hyphenated-word and
 * version tokens of the Postgres parser. Newlines stay, so line numbers of the
 * highlighted text still point into the original body.
 */
function toSearchText(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .replace(/[^\p{L}\p{N}\n]+/gu, " ");
}

/** Postgres text cannot hold NUL, which extracted documents occasionally do. */
function storableText(text: string): string {
  return text.replaceAll("\0", "");
}

export async function removeCollection(
  sql: SqlClient,
  indexRoot: string,
  collection: string
): Promise<void> {
  await sql.run(
    "DELETE FROM kb_search_docs WHERE index_root = $1 AND collection = $2",
    [indexRoot, collection]
  );
}

const UPSERT_DOCUMENT = (tsvInput: string) =>
  `INSERT INTO kb_search_docs (index_root, collection, path, mtime_ms, size, body, search_text, tsv)
   VALUES ($1, $2, $3, $4, $5, $6, $7, to_tsvector('${TS_CONFIG}', ${tsvInput}))
   ON CONFLICT (index_root, collection, path) DO UPDATE SET
     mtime_ms = EXCLUDED.mtime_ms,
     size = EXCLUDED.size,
     body = EXCLUDED.body,
     search_text = EXCLUDED.search_text,
     tsv = EXCLUDED.tsv`;

/**
 * A tsvector holds at most 1 MB of distinct words. A document past that (noisy
 * OCR, encoded blobs) is indexed from its beginning instead of not at all.
 */
const TSVECTOR_FALLBACK_CHARS = 500_000;

/**
 * Brings the index up to date for the files `patterns` match under `root` and
 * returns their relative paths. Rows for files that no longer exist are
 * dropped; rows for files outside this pattern stay, so alternating filename
 * filters do not rebuild the index.
 */
export async function syncCollection(
  sql: SqlClient,
  indexRoot: string,
  collection: string,
  root: string,
  patterns: string[]
): Promise<string[]> {
  const paths: string[] = [];

  for (const pattern of patterns) {
    for await (const path of new Bun.Glob(pattern).scan({ cwd: root })) {
      paths.push(path);
    }
  }

  const known = new Map(
    (
      await sql.many<{
        id: number;
        mtimeMs: number;
        path: string;
        size: number;
      }>(
        `SELECT id, path, mtime_ms AS "mtimeMs", size FROM kb_search_docs
         WHERE index_root = $1 AND collection = $2`,
        [indexRoot, collection]
      )
    ).map((row) => [row.path, row])
  );

  const scanned = new Set(paths);

  for (const [path, row] of known) {
    if (!(scanned.has(path) || (await Bun.file(join(root, path)).exists()))) {
      await sql.run("DELETE FROM kb_search_docs WHERE id = $1", [row.id]);
    }
  }

  for (const path of paths) {
    const file = Bun.file(join(root, path));
    const previous = known.get(path);

    if (
      previous &&
      previous.mtimeMs === file.lastModified &&
      previous.size === file.size
    ) {
      continue;
    }

    const body = storableText(await file.text());

    const params = [
      indexRoot,
      collection,
      path,
      file.lastModified,
      file.size,
      body,
      toSearchText(body),
    ];

    try {
      await sql.run(UPSERT_DOCUMENT("$7"), params);
    } catch (error) {
      if (!String(error).includes("too long for tsvector")) {
        throw error;
      }

      await sql.run(
        UPSERT_DOCUMENT(`left($7, ${TSVECTOR_FALLBACK_CHARS})`),
        params
      );
    }
  }

  return paths;
}

const HIGHLIGHT_OPEN = "\u0002";

const HIGHLIGHT_CLOSE = "\u0003";

const HEADLINE_OPTIONS = `HighlightAll=true, StartSel=${HIGHLIGHT_OPEN}, StopSel=${HIGHLIGHT_CLOSE}`;

export interface CollectionQuery {
  /** Only the wanted terms: what the snippet highlights. */
  highlight: string;
  /** Every term as a tsquery: what a document must match. */
  match: string;
}

/**
 * Ranks the collection's documents among `paths` with `ts_rank_cd` and reduces
 * each hit to its snippet. The headline (the whole document with every matched
 * word marked) is computed only for the rows the limit keeps.
 */
export async function queryCollection(
  sql: SqlClient,
  indexRoot: string,
  collection: string,
  paths: string[],
  query: CollectionQuery,
  limit: number
): Promise<Array<{ path: string; snippet: SnippetResult }>> {
  const rows = await sql.many<{ body: string; marked: string; path: string }>(
    `SELECT hit.path, hit.body,
            ts_headline('${TS_CONFIG}', hit.search_text, to_tsquery('${TS_CONFIG}', $6), $7) AS marked
     FROM (
       SELECT d.id, d.path, d.body, d.search_text, ts_rank_cd(d.tsv, q) AS rank
       FROM kb_search_docs d, to_tsquery('${TS_CONFIG}', $1) q
       WHERE d.tsv @@ q
         AND d.index_root = $2
         AND d.collection = $3
         AND d.path IN (SELECT jsonb_array_elements_text($4::text::jsonb))
       ORDER BY rank DESC, d.id
       LIMIT $5
     ) hit
     ORDER BY hit.rank DESC, hit.id`,
    [
      query.match,
      indexRoot,
      collection,
      JSON.stringify(paths),
      limit,
      query.highlight,
      HEADLINE_OPTIONS,
    ]
  );

  return rows.map((row) => ({
    path: row.path,
    snippet: extractSnippet(row.marked, row.body, 16_000),
  }));
}

export type FtsOperator = "AND" | "OR";

interface FtsTerm {
  phrase: boolean;
  /** Words separated by single spaces. */
  text: string;
}

export interface FtsTerms {
  negative: FtsTerm[];
  positive: FtsTerm[];
}

/**
 * Splits free text into search terms: quoted phrases and hyphenated or dotted
 * tokens (`gpt-4`, `3.14.0`) are phrases, and a leading `-` excludes a term.
 * Returns null when nothing searchable is left.
 */
export function parseFtsTerms(query: string): FtsTerms | null {
  const positive: FtsTerm[] = [];
  const negative: FtsTerm[] = [];

  for (const match of query.matchAll(/(-?)(?:"([^"]*)"|(\S+))/gu)) {
    const negated = match[1] === "-" || (match[3]?.startsWith("-") ?? false);
    const text = match[2] ?? match[3]?.replace(/^-/u, "") ?? "";

    const parts = toSearchText(text)
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean);

    if (parts.length === 0) {
      continue;
    }

    (negated ? negative : positive).push({
      phrase: match[2] !== undefined || parts.length > 1,
      text: parts.join(" "),
    });
  }

  return positive.length > 0 ? { negative, positive } : null;
}

/**
 * Builds the tsquery. Plain words match as prefixes (`:*`), except that a word
 * of one or two characters only matches itself under `OR`: there `do` or `I`
 * would otherwise pull in every document with `does` or `is`. Phrases join
 * their words with `<->`. Excluded terms always stay excluded.
 */
export function joinFtsTerms(
  terms: FtsTerms,
  operator: FtsOperator
): CollectionQuery {
  // Terms hold only letters, digits and single spaces, so quoting each word
  // keeps tsquery operators out of them.
  const format = (term: FtsTerm) => {
    const words = term.text.split(" ").map((word) => `'${word}'`);

    if (term.phrase) {
      return `(${words.join(" <-> ")})`;
    }

    return operator === "OR" && term.text.length < 3
      ? words[0]!
      : `${words[0]}:*`;
  };

  const highlight = `(${terms.positive.map(format).join(operator === "AND" ? " & " : " | ")})`;

  return {
    highlight,
    match: [
      highlight,
      ...terms.negative.map((term) => `!${format(term)}`),
    ].join(" & "),
  };
}

export interface SnippetResult {
  line: number;
  text: string;
}

/**
 * Picks the line with the most distinct highlighted words and returns the
 * original lines around it. `ts_headline` marked the words with the search
 * configuration, so stems and prefixes point at the line that matched, and
 * excluded terms are never highlighted. `marked` has the same lines as `body`.
 */
function extractSnippet(
  marked: string,
  body: string,
  maxLength: number
): SnippetResult {
  const markedLines = marked.split("\n");

  let bestLine = 0;
  let bestScore = 0;

  for (const [index, line] of markedLines.entries()) {
    const tokens = new Set(
      Array.from(
        line.matchAll(/\u0002([^\u0003]*)/gu),
        (match) => match[1]?.toLowerCase() ?? ""
      )
    );

    if (tokens.size > bestScore) {
      bestLine = index;
      bestScore = tokens.size;
    }
  }

  const lines = body.split("\n");
  const start = Math.max(0, bestLine - 1);
  const snippetLines = lines.slice(start, bestLine + 3);
  const text = snippetLines.join("\n");
  const header = `@@ -${start + 1},${snippetLines.length} @@ (${start} before, ${Math.max(0, lines.length - start - snippetLines.length)} after)`;

  return {
    line: bestLine + 1,
    text: `${header}\n${text.length > maxLength ? `${text.slice(0, maxLength - 3)}...` : text}`,
  };
}
