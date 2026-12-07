/**
 * Name and field normalisation helpers (contracts/engine.md "Normalisation for name matching").
 * Pure: no I/O, no clock.
 */

const STRIPPED = /[.,;:'"()]/g;
const WHITESPACE = /\s+/g;

/** Lower-case, strip `.,;:'"()`, collapse whitespace and trim. */
export function normaliseName(value: string): string {
  return value.toLowerCase().replace(STRIPPED, '').replace(WHITESPACE, ' ').trim();
}

/** A field counts as empty when it is null/undefined, a blank string or an empty array. */
export function isEmptyValue(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

/**
 * Plain text of a Jira field value: strings and numbers as-is, option/user objects by
 * `value`, `name` or `displayName`, arrays joined with ", ". Unknown shapes give "".
 */
export function fieldText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) {
    return value
      .map(fieldText)
      .filter((part) => part !== '')
      .join(', ');
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    for (const key of ['value', 'name', 'displayName'] as const) {
      const inner = record[key];
      if (typeof inner === 'string') return inner;
    }
  }
  return '';
}

/** Numeric value of a field (numbers or numeric strings such as "120,000.50"), else null. */
export function fieldNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string') {
    const cleaned = value.replace(/[,\s]/g, '');
    if (cleaned === '' || !/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
    return Number(cleaned);
  }
  return null;
}
