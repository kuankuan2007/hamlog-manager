export type SearchValues = Record<string, string[]>;

export function parseSearch(search: string): SearchValues {
  const values: SearchValues = Object.create(null) as SearchValues;
  for (const [key, value] of new URLSearchParams(search)) {
    (values[key] ??= []).push(value);
  }
  return values;
}

export function updateSearchKey(
  url: URL,
  key: string,
  values: readonly string[] | undefined
): void {
  url.searchParams.delete(key);
  if (values) for (const value of values) url.searchParams.append(key, value);
}
