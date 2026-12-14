/**
 * C-7 Linked page (FR-016): every linked Confluence page has more than template text. The
 * service measures each page and throws the body away (research R9), so only lengths reach here.
 */
import type { CheckFn } from '../types';
import { CONFLUENCE_NOT_INSTALLED, COULD_NOT_VERIFY, formatNumber, unavailable } from './text';

export const linkedPage: CheckFn<'linkedPage'> = (config, { snapshot }) => {
  const pages = snapshot.linkedPages;
  if (unavailable(snapshot, 'confluenceNotInstalled') && (pages === null || pages.some((p) => !p.found))) {
    return { outcome: 'flag', reason: `${COULD_NOT_VERIFY} ${CONFLUENCE_NOT_INSTALLED}` };
  }
  if (pages === null) {
    return { outcome: 'flag', reason: `${COULD_NOT_VERIFY} the linked pages could not be read.` };
  }
  if (pages.length === 0) return { outcome: 'na', reason: 'No Confluence page is linked.' };

  const min = config.params.minContentChars;
  const missing = pages.find((p) => !p.found);
  if (missing) {
    return {
      outcome: 'flag',
      reason: 'A linked page could not be opened. It may have been deleted, or you cannot see it.',
      evidence: missing.url,
    };
  }
  const short = pages.find((p) => (p.contentChars ?? 0) < min);
  if (short) {
    return {
      outcome: 'flag',
      reason: `A linked page has only ${formatNumber(short.contentChars ?? 0)} characters of content. At least ${formatNumber(min)} are needed.`,
      evidence: short.url,
    };
  }
  const [only] = pages;
  if (pages.length === 1 && only) {
    return {
      outcome: 'pass',
      reason: `The linked page has ${formatNumber(only.contentChars ?? 0)} characters of content (at least ${formatNumber(min)} needed).`,
    };
  }
  const all = pages.length === 2 ? 'Both linked pages' : `All ${pages.length} linked pages`;
  return {
    outcome: 'pass',
    reason: `${all} have at least ${formatNumber(min)} characters of content.`,
  };
};
