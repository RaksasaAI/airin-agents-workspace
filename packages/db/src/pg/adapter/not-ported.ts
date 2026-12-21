/**
 * Placeholder for adapter methods not yet ported to Postgres. Removed once
 * every domain file is ported.
 */
export function notPorted<T>(names: readonly string[]): T {
  const methods: Record<string, () => Promise<never>> = {};

  for (const name of names) {
    methods[name] = () =>
      Promise.reject(
        new Error(`DatabaseAdapter.${name} is not ported to Postgres yet`)
      );
  }

  return methods as T;
}
