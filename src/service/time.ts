/** Date helpers for the service layer (research R12). */

/** Today's date (YYYY-MM-DD) in an IANA time zone. Falls back to UTC for an unknown zone. */
export function todayIn(now: Date, timeZone: string): string {
  try {
    return formatDay(now, timeZone);
  } catch {
    return formatDay(now, 'UTC');
  }
}

function formatDay(now: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}
