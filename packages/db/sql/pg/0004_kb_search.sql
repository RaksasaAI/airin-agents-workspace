-- Knowledge base lexical search index (was <profileRoot>/.kb-search.sqlite, FTS5).
-- A cache rebuilt from the extracted files on disk: rows hold no data that
-- cannot be read again from the knowledge base directory.

-- FTS5 used `porter unicode61`, which has no stop words. The stock `english`
-- configuration drops words such as "how", "it" or "the" from both documents
-- and queries, so this copy maps words to the same Snowball English stemmer
-- without the stop word list.
CREATE TEXT SEARCH DICTIONARY kb_english_stem (
  TEMPLATE = snowball,
  LANGUAGE = english
);

CREATE TEXT SEARCH CONFIGURATION kb_english (COPY = english);

ALTER TEXT SEARCH CONFIGURATION kb_english
  ALTER MAPPING FOR asciiword, asciihword, hword_asciipart, word, hword, hword_part
  WITH kb_english_stem;

CREATE TABLE kb_search_docs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- Canonical (realpath) profile knowledge base directory the index belongs to.
  index_root TEXT NOT NULL,
  -- Search scope: profile, organization or parent.
  collection TEXT NOT NULL,
  -- File path relative to the collection root.
  path TEXT NOT NULL,
  -- Change detection: the file is reindexed when either differs.
  mtime_ms DOUBLE PRECISION NOT NULL,
  size BIGINT NOT NULL,
  -- Original text, returned in snippets.
  body TEXT NOT NULL,
  -- Body with every character that is not a letter, digit or newline replaced
  -- by a space, so tokens split as FTS5 unicode61 split them.
  search_text TEXT NOT NULL,
  tsv tsvector NOT NULL,
  UNIQUE (index_root, collection, path)
);

CREATE INDEX kb_search_docs_tsv_idx ON kb_search_docs USING GIN (tsv);
