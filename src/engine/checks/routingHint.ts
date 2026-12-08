/**
 * Routing hint (FR-020, stretch): suggests a senior reviewer for high-risk requests.
 * Information only: never a flag, never counted, and nothing is reassigned. A person decides.
 */
import { fieldNumber, isEmptyValue } from '../normalise';
import type { CheckFn } from '../types';
import { formatNumber } from './text';

export const routingHint: CheckFn<'routingHint'> = (config, { snapshot }) => {
  const { highRisk, valueFieldId, threshold } = config.params;
  const suggestion = config.params.suggestion.trim();
  const suggest = (why: string) => ({ outcome: 'pass' as const, info: true, reason: `${suggestion} ${why}` });
  const none = (why: string) => ({ outcome: 'na' as const, info: true, reason: why });

  if (highRisk) return suggest('This request type is marked high risk.');
  if (!valueFieldId || threshold === undefined) {
    return none('No suggestion: this request type is not marked high risk.');
  }
  const raw = snapshot.fields[valueFieldId];
  const value = isEmptyValue(raw) ? null : fieldNumber(raw);
  if (value === null) return none('No suggestion: the value is missing or not a number.');
  if (value > threshold) {
    return suggest(`The value ${formatNumber(value)} is above ${formatNumber(threshold)}.`);
  }
  return none(`No suggestion: the value ${formatNumber(value)} is not above ${formatNumber(threshold)}.`);
};
