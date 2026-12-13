/**
 * History with this counterparty (FR-076): up to three other requests with the same
 * counterparty, newest first. Information only: never a flag.
 */
import type { CheckFn } from '../types';
import { counterpartyOf, outcomeOf, sameCounterparty } from './context';
import { plural } from './text';

const SHOWN = 3;

export const counterpartyHistory: CheckFn<'counterpartyHistory'> = (config, { snapshot }) => {
  const own = counterpartyOf(snapshot, config.params.counterpartyFieldId);
  if (own.key === '') {
    return { outcome: 'na', info: true, reason: 'The counterparty field is empty, so there is no history to show.' };
  }
  const others = snapshot.context?.otherRequests;
  if (!others) {
    return { outcome: 'na', info: true, reason: 'Other requests in the project could not be read.' };
  }
  const same = sameCounterparty(snapshot, others, own.key);
  if (same.length === 0) {
    return { outcome: 'pass', info: true, reason: `No other requests with ${own.name} in the project.` };
  }
  const named = same.slice(0, SHOWN);
  const shown = named.map((r) => `${r.key} ${r.requestTypeName ?? 'request'}, ${outcomeOf(r)}`);
  const more = same.length > SHOWN ? ` (+${same.length - SHOWN} more)` : '';
  return {
    outcome: 'pass',
    info: true,
    reason: `${plural(same.length, 'other request')} with ${own.name}: ${shown.join('; ')}${more}.`,
    evidence: named.map((r) => r.key).join(', '),
    refs: named.map((r) => ({ key: r.key, detail: r.counterparty })),
    redacted: { reason: `${plural(same.length, 'other request')} with ${own.name} in this project.` },
  };
};
