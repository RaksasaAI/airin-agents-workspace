/**
 * Splits a Postgres SQL script into top-level statements. Quotes, comments
 * and dollar-quoted bodies (`$$ BEGIN … END; $$`) are kept whole, so a `;`
 * inside them does not end a statement. Empty statements are dropped.
 */
export function splitSqlStatements(script: string): string[] {
  const statements: string[] = [];
  let start = 0;
  let index = 0;

  const push = (end: number) => {
    const text = script.slice(start, end).trim();

    if (text && stripLeadingComments(text)) {
      statements.push(text);
    }
  };

  while (index < script.length) {
    const char = script[index];
    const next = script[index + 1];

    if (char === "-" && next === "-") {
      const end = script.indexOf("\n", index);
      index = end === -1 ? script.length : end + 1;
    } else if (char === "/" && next === "*") {
      index = skipBlockComment(script, index);
    } else if (char === "'" || char === '"') {
      index = skipQuoted(script, index, char);
    } else if (char === "$") {
      index = skipDollarQuoted(script, index);
    } else if (char === ";") {
      push(index);
      index += 1;
      start = index;
    } else {
      index += 1;
    }
  }

  push(script.length);

  return statements;
}

function skipBlockComment(script: string, from: number): number {
  let depth = 0;
  let index = from;

  while (index < script.length) {
    if (script.startsWith("/*", index)) {
      depth += 1;
      index += 2;
    } else if (script.startsWith("*/", index)) {
      depth -= 1;
      index += 2;

      if (depth === 0) {
        return index;
      }
    } else {
      index += 1;
    }
  }

  return script.length;
}

function skipQuoted(script: string, from: number, quote: string): number {
  // E'…' strings take backslash escapes; plain strings double the quote.
  const escaped = quote === "'" && /[eE]$/.test(script.slice(0, from));
  let index = from + 1;

  while (index < script.length) {
    const char = script[index];

    if (escaped && char === "\\") {
      index += 2;
    } else if (char === quote) {
      if (script[index + 1] === quote) {
        index += 2;
      } else {
        return index + 1;
      }
    } else {
      index += 1;
    }
  }

  return script.length;
}

const DOLLAR_TAG = /^\$([A-Za-z_][A-Za-z0-9_]*)?\$/;

function skipDollarQuoted(script: string, from: number): number {
  // `$1` is a parameter and `a$b` an identifier, not a dollar quote.
  if (/[A-Za-z0-9_]$/.test(script.slice(0, from))) {
    return from + 1;
  }

  const tag = DOLLAR_TAG.exec(script.slice(from))?.[0];

  if (!tag) {
    return from + 1;
  }

  const end = script.indexOf(tag, from + tag.length);

  return end === -1 ? script.length : end + tag.length;
}

function stripLeadingComments(statement: string): string {
  let text = statement.trimStart();

  for (;;) {
    if (text.startsWith("--")) {
      const end = text.indexOf("\n");
      text = end === -1 ? "" : text.slice(end + 1).trimStart();
    } else if (text.startsWith("/*")) {
      text = text.slice(skipBlockComment(text, 0)).trimStart();
    } else {
      return text;
    }
  }
}

const TRANSACTION_CONTROL =
  /^(BEGIN|START\s+TRANSACTION|COMMIT|END|ROLLBACK|ABORT|SAVEPOINT|RELEASE|PREPARE\s+TRANSACTION)\b/i;

/**
 * True when a statement ends, opens or splits the caller's transaction. A
 * script run inside a host transaction must not contain one: a `COMMIT` would
 * make its earlier statements permanent even when a later one fails.
 */
export function isTransactionControlStatement(statement: string): boolean {
  return TRANSACTION_CONTROL.test(stripLeadingComments(statement));
}
