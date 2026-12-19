/**
 * One catalog: English and Indonesian text under the same keys. The Indonesian
 * side must have every English key, so a missing translation fails typecheck.
 */
export interface Catalog<K extends string> {
  en: Readonly<Record<K, string>>;
  id: Readonly<Record<K, string>>;
}

export function defineMessages<
  const E extends Record<string, string>,
>(catalog: {
  en: E;
  id: { readonly [K in keyof E]: string };
}): Catalog<keyof E & string> {
  return catalog;
}

type KeysOf<C> = C extends Catalog<infer K> ? K : never;

/** Joins catalogs that live in separate files (each file stays small). */
export function mergeMessages<const C extends readonly Catalog<string>[]>(
  ...catalogs: C
): Catalog<KeysOf<C[number]>> {
  return {
    en: Object.assign({}, ...catalogs.map((catalog) => catalog.en)),
    id: Object.assign({}, ...catalogs.map((catalog) => catalog.id)),
  };
}
