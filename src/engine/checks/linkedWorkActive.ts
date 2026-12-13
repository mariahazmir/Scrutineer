/**
 * Linked work still active (FR-077): no issue linked to the request was resolved as cancelled,
 * declined, duplicate, won't do or rejected (configurable). If one was, the request may no
 * longer be needed, so the requester confirms.
 */
import type { CheckFn } from '../types';
import { endedAs, endedNotDone, unreadable } from './context';
import { andList, plural } from './text';

export const linkedWorkActive: CheckFn<'linkedWorkActive'> = (config, { snapshot }) => {
  const links = snapshot.context?.linkedIssues;
  if (!links) return unreadable('The linked issues');
  if (links.length === 0) return { outcome: 'na', reason: 'No work is linked to this request.' };

  const list = config.params.notDoneResolutions?.length ? config.params.notDoneResolutions : undefined;
  const closed = links.filter((l) => endedNotDone(l, list));
  if (closed.length === 0) {
    return {
      outcome: 'pass',
      reason: `${plural(links.length, 'linked issue')}, none closed as not needed.`,
    };
  }
  const described = closed.map((l) => `${l.key} ("${l.summary}"), which this request ${l.linkType}, was closed as ${endedAs(l)}`);
  const endings = [...new Set(closed.map((l) => endedAs(l)))];
  const hidden =
    closed.length === 1
      ? `Work linked to this request was closed as ${endings[0]}.`
      : `${closed.length} issues linked to this request were closed as ${andList(endings)}.`;
  return {
    outcome: 'flag',
    reason: `${andList(described)}. Confirm this request is still needed.`,
    evidence: closed.map((l) => `${l.key}: ${endedAs(l)}`).join('; '),
    refs: closed.map((l) => ({ key: l.key, detail: l.summary })),
    redacted: { reason: `${hidden} Confirm this request is still needed.`, evidence: endings.join('; ') },
  };
};
