/**
 * C-5 Deadline set and not past (FR-014). Compares against IssueSnapshot.today, never the
 * clock (Constitution III). Due today counts as not past.
 */
import { fieldText, isEmptyValue } from '../normalise';
import type { CheckFn } from '../types';
import { COULD_NOT_VERIFY, plural } from './text';

const DATE_PREFIX = /^(\d{4})-(\d{2})-(\d{2})/;

/** Day number of a YYYY-MM-DD date (UTC calendar arithmetic, no time zone involved). */
function dayNumber(isoDate: string): number | null {
  const m = DATE_PREFIX.exec(isoDate);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const ms = Date.UTC(y, mo - 1, d);
  const check = new Date(ms);
  // Reject impossible dates such as 2026-02-31.
  if (check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return null;
  return ms / 86_400_000;
}

export const deadline: CheckFn<'deadline'> = (config, { snapshot }) => {
  const fieldId = config.params.dueFieldId || 'duedate';
  const raw = snapshot.fields[fieldId];
  if (isEmptyValue(raw)) return { outcome: 'flag', reason: 'No due date is set.' };

  const text = fieldText(raw).trim();
  const due = dayNumber(text);
  const today = dayNumber(snapshot.today);
  if (due === null) {
    return { outcome: 'flag', reason: `${COULD_NOT_VERIFY} the due date "${text}" is not a date.` };
  }
  if (today === null) {
    return { outcome: 'flag', reason: `${COULD_NOT_VERIFY} today's date is not known.` };
  }

  const dueDate = text.slice(0, 10);
  const diff = due - today;
  if (diff < 0) {
    return {
      outcome: 'flag',
      reason: `The due date ${dueDate} has passed (${plural(-diff, 'day')} ago).`,
    };
  }
  if (diff === 0) return { outcome: 'pass', reason: `Due ${dueDate}, which is today.` };
  return { outcome: 'pass', reason: `Due ${dueDate}, in ${plural(diff, 'day')}.` };
};
