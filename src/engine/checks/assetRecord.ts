/**
 * Counterparty in Assets (FR-080): the counterparty is an object of the configured Assets type,
 * its status (when configured) is accepted and its expiry date (when configured) is not past.
 */
import { normaliseName } from '../normalise';
import type { CheckFn } from '../types';
import { EMPTY_COUNTERPARTY, counterpartyOf, unreadable } from './context';
import { COULD_NOT_VERIFY, quotedList, unavailable } from './text';

export const assetRecord: CheckFn<'assetRecord'> = (config, { snapshot }) => {
  const { counterpartyFieldId, objectTypeName, statusAttribute, okStatuses, expiryAttribute } = config.params;
  if (unavailable(snapshot, 'assetsAbsent')) {
    return { outcome: 'na', reason: "Assets isn't available on this site." };
  }
  const own = counterpartyOf(snapshot, counterpartyFieldId);
  if (own.key === '') return EMPTY_COUNTERPARTY;
  const records = snapshot.context?.assetRecords?.[config.id];
  if (unavailable(snapshot, 'assetsNoAccess')) {
    return {
      outcome: 'flag',
      reason: `${COULD_NOT_VERIFY} Scrutineer cannot read the ${objectTypeName} list in Assets. An Assets admin can give the app the Users role on that object schema (see the setup guide).`,
    };
  }
  if (records === undefined || records === null) return unreadable(`The ${objectTypeName} list in Assets`);

  const record = records.find((r) => normaliseName(r.label) === own.key);
  if (!record) {
    return { outcome: 'flag', reason: `${own.name} is not in the ${objectTypeName} list in Assets.` };
  }
  const name = `${record.objectKey} ${record.label}`;

  if (statusAttribute && okStatuses && okStatuses.length > 0) {
    const status = record.attributes[statusAttribute] ?? '';
    const ok = okStatuses.some((s) => s.trim().toLowerCase() === status.trim().toLowerCase());
    if (!ok) {
      return {
        outcome: 'flag',
        reason: `${name}: ${statusAttribute} is ${status ? `"${status}"` : 'empty'}, not ${quotedList(okStatuses)}.`,
        evidence: record.objectKey,
      };
    }
  }
  if (expiryAttribute) {
    const expiry = (record.attributes[expiryAttribute] ?? '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expiry)) {
      return { outcome: 'flag', reason: `${name}: ${expiryAttribute} is empty or not a date.`, evidence: record.objectKey };
    }
    if (expiry < snapshot.today) {
      return { outcome: 'flag', reason: `${name}: ${expiryAttribute} was ${expiry}, which has passed.`, evidence: record.objectKey };
    }
  }
  return { outcome: 'pass', reason: `${name} is in the ${objectTypeName} list in Assets.`, evidence: record.objectKey };
};
