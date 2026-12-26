// Filters, sorting and the open job live in the address, so Back, reload and pasted links keep them.
export function setUrl(changes: Record<string, string>, replace = false): void {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(changes)) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  if (replace) window.history.replaceState(null, '', url);
  else window.history.pushState(null, '', url);
}

// A sort is a column name, with "-" in front when it runs from high to low. Unknown values fall back.
export const readSort = (value: string | null, columns: readonly string[], fallback: string): string =>
  value && columns.includes(value.replace(/^-/, '')) ? value : fallback;
