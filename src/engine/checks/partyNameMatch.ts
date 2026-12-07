/** C-9 Party name match (FR-018): the counterparty field's name appears in the newest draft. */
import { fieldText, normaliseName } from '../normalise';
import type { CheckFn } from '../types';
import { located, readableDocuments } from './documents';

export const partyNameMatch: CheckFn<'partyNameMatch'> = (config, { snapshot }) => {
  const docs = readableDocuments(snapshot);
  if (!Array.isArray(docs)) return docs;

  const name = fieldText(snapshot.fields[config.params.fieldId]).trim();
  const wanted = normaliseName(name);
  if (wanted === '') {
    return {
      outcome: 'na',
      reason: 'The party name field is empty, so there is nothing to compare.',
    };
  }

  const newest = docs[0];
  if (!newest) return { outcome: 'na', reason: 'No .docx draft is attached.' };

  const paragraph = newest.paragraphs.findIndex((p) => normaliseName(p).includes(wanted));
  // A name can wrap across two paragraphs only in odd layouts; check the whole text too.
  const anywhere =
    paragraph >= 0 || normaliseName(newest.paragraphs.join(' ')).includes(wanted);
  if (!anywhere) {
    return {
      outcome: 'flag',
      reason: `"${name}" does not appear in ${newest.filename}, the newest draft.`,
    };
  }
  const result = { outcome: 'pass' as const, reason: `"${name}" appears in ${newest.filename}.` };
  return paragraph >= 0
    ? { ...result, evidence: located(name, newest.filename, paragraph + 1) }
    : result;
};
