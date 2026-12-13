/**
 * Earlier request required (FR-075): a resolved request of the chosen type for the same
 * counterparty exists in the legal project, such as a signed NDA before a vendor agreement.
 * Requests resolved as cancelled, declined, duplicate, won't do or rejected do not count.
 */
import type { CheckFn } from '../types';
import { ANOTHER_REQUEST, EMPTY_COUNTERPARTY, counterpartyOf, daysBefore, endedNotDone, outcomeOf, sameCounterparty, unreadable } from './context';
import { andList, plural } from './text';

export const priorRequest: CheckFn<'priorRequest'> = (config, { snapshot }) => {
  const { counterpartyFieldId, requestTypeId, requestTypeName, withinDays } = config.params;
  const own = counterpartyOf(snapshot, counterpartyFieldId);
  if (own.key === '') return EMPTY_COUNTERPARTY;
  const others = snapshot.context?.otherRequests;
  if (!others) return unreadable('Other requests in the project');

  const since = withinDays ? daysBefore(snapshot.today, withinDays) : null;
  const ofType = sameCounterparty(snapshot, others, own.key).filter((r) => r.requestTypeId === requestTypeId);
  const done = ofType.find(
    (r) =>
      r.statusCategory === 'done' &&
      !endedNotDone(r) &&
      (since === null || (r.resolvedOn !== null && r.resolvedOn >= since)),
  );
  if (done) {
    return {
      outcome: 'pass',
      reason: `${done.key} (${requestTypeName}) for ${own.name} was resolved: ${outcomeOf(done)}.`,
      evidence: done.key,
      refs: [{ key: done.key, detail: done.counterparty }],
      redacted: {
        reason: `${own.name} has a resolved ${requestTypeName} request: ${ANOTHER_REQUEST}.`,
      },
    };
  }
  const window = since ? ` since ${since}` : '';
  const named = ofType.slice(0, 3);
  const seen = named.map((r) => `${r.key} is ${outcomeOf(r)}`);
  const none = `No resolved ${requestTypeName} request for ${own.name} was found in the project${window}.`;
  if (named.length === 0) return { outcome: 'flag', reason: none };
  return {
    outcome: 'flag',
    reason: `${none} ${andList(seen)}.`,
    refs: named.map((r) => ({ key: r.key, detail: r.counterparty })),
    redacted: {
      reason: `${none} ${plural(ofType.length, `other ${requestTypeName} request`)} for ${own.name} did not count.`,
    },
  };
};
