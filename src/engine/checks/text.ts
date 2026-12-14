/** Small, deterministic text helpers shared by the checks (no locale or clock). */

/** `"a"`, `"a" or "b"`, `"a", "b" or "c"`. */
export function quotedList(words: readonly string[], conjunction = 'or'): string {
  const quoted = words.map((w) => `"${w}"`);
  if (quoted.length <= 1) return quoted.join('');
  return `${quoted.slice(0, -1).join(', ')} ${conjunction} ${quoted[quoted.length - 1]}`;
}

/** `a`, `a and b`, `a, b and c` (unquoted). */
export function andList(names: readonly string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** 120000 → "120,000"; 1234.5 → "1,234.5". Independent of the runtime locale. */
export function formatNumber(value: number): string {
  const [whole = '0', fraction] = Math.abs(value).toString().split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${value < 0 ? '-' : ''}${grouped}${fraction ? `.${fraction}` : ''}`;
}

export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

export const COULD_NOT_VERIFY = 'Could not verify:';

/** Why Confluence checks cannot run (FR-088). Points to the setup step. */
export const CONFLUENCE_NOT_INSTALLED =
  "Scrutineer isn't installed on Confluence on this site. A site admin can install it there too (the Confluence step in the setup guide).";

/** True when this run found that product unusable. */
export function unavailable(
  snapshot: { unavailable?: readonly string[] },
  source: 'assetsAbsent' | 'assetsNoAccess' | 'confluenceNotInstalled',
): boolean {
  return snapshot.unavailable?.includes(source) ?? false;
}

/** Locale-independent string comparison for sorting. */
export function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
