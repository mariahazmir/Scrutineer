/** C-1 Required attachment (FR-010). */
import type { CheckFn } from '../types';
import { compare, COULD_NOT_VERIFY, quotedList } from './text';

export const requiredAttachment: CheckFn<'requiredAttachment'> = (config, { snapshot }) => {
  const keywords = config.params.keywords.map((k) => k.trim()).filter((k) => k !== '');
  if (keywords.length === 0) {
    return { outcome: 'flag', reason: `${COULD_NOT_VERIFY} this check has no filename keywords.` };
  }

  const lower = keywords.map((k) => k.toLowerCase());
  const matches = snapshot.attachments
    .filter((a) => lower.some((k) => a.filename.toLowerCase().includes(k)))
    // Newest first; ties broken by filename so the result never depends on API order.
    // Plain code-unit comparison: localeCompare would depend on the runtime locale.
    .sort((a, b) => compare(b.created, a.created) || compare(a.filename, b.filename));

  const newest = matches[0];
  if (!newest) {
    return {
      outcome: 'flag',
      reason: `No attachment has ${quotedList(keywords)} in its filename.`,
    };
  }
  const more = matches.length > 1 ? ` (newest of ${matches.length} matching files)` : '';
  return { outcome: 'pass', reason: `Attached: "${newest.filename}"${more}.` };
};
