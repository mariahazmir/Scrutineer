/**
 * Field matches the draft (FR-074): the request's value for a text or number field appears in the
 * newest draft. Amounts are compared as numbers, so "120,000", "$120,000.00" and "120k" match.
 */
import { fieldNumber, fieldText, isEmptyValue, normaliseName } from '../normalise';
import type { CheckFn } from '../types';
import { NO_DOCX_REASON, evidenceList, located, readableDocuments } from './documents';
import { andList, formatNumber } from './text';

const SHOWN = 3;

export interface Amount {
  text: string;
  value: number;
  paragraph: number;
}

const AMOUNT =
  /(?:[$€£¥]\s?|\b(?:USD|EUR|GBP|AUD|SGD|MYR|RM)\s?)?\d+(?:[,\s]\d{3})*(?:\.\d+)?(?:\s?(?:k|m|million|thousand)\b)?/gi;

/** Amounts written with digits in one paragraph. Plain 4-digit years and small numbers are skipped. */
export function amountsIn(text: string, paragraph: number): Amount[] {
  const found: Amount[] = [];
  for (const match of text.matchAll(AMOUNT)) {
    const raw = match[0].trim();
    const suffix = /(k|thousand)$/i.test(raw) ? 1_000 : /(m|million)$/i.test(raw) ? 1_000_000 : 1;
    const hasCurrency = /^[$€£¥A-Z]/i.test(raw);
    const digits = raw.replace(/^[^\d]+/, '').replace(/[^\d.]+$/, '').replace(/[,\s]/g, '');
    if (digits === '' || !/^\d+(\.\d+)?$/.test(digits)) continue;
    const value = Number(digits) * suffix;
    const plain = suffix === 1 && !hasCurrency && !/[,\s]/.test(raw);
    if (plain && /^(19|20)\d\d$/.test(digits)) continue; // a year
    if (value < 100 && !hasCurrency && suffix === 1) continue; // clause numbers, days
    found.push({ text: raw, value, paragraph });
  }
  return found;
}

export const fieldInDraft: CheckFn<'fieldInDraft'> = (config, { snapshot }) => {
  const docs = readableDocuments(snapshot);
  if (!Array.isArray(docs)) return docs;
  const newest = docs[0];
  if (!newest) return { outcome: 'na', reason: NO_DOCX_REASON };

  const { fieldId, fieldName, match } = config.params;
  const raw = snapshot.fields[fieldId];
  if (isEmptyValue(raw)) {
    return { outcome: 'na', reason: `${fieldName} is empty, so there is nothing to compare.` };
  }

  if (match === 'text') {
    const value = fieldText(raw).trim();
    const wanted = normaliseName(value);
    const paragraph = newest.paragraphs.findIndex((p) => normaliseName(p).includes(wanted));
    if (paragraph < 0) {
      return {
        outcome: 'flag',
        reason: `The request says ${fieldName} is "${value}", but ${newest.filename}, the newest draft, does not mention it.`,
      };
    }
    return {
      outcome: 'pass',
      reason: `"${value}" (${fieldName}) appears in ${newest.filename}.`,
      evidence: located(value, newest.filename, paragraph + 1),
    };
  }

  const value = fieldNumber(raw);
  if (value === null) {
    return { outcome: 'na', reason: `${fieldName} is not a number, so it cannot be compared.` };
  }
  const amounts = newest.paragraphs.flatMap((p, i) => amountsIn(p, i + 1));
  const same = amounts.find((a) => Math.abs(a.value - value) < 0.005);
  if (same) {
    return {
      outcome: 'pass',
      reason: `${newest.filename} mentions ${formatNumber(value)}, the same as ${fieldName} on the request.`,
      evidence: located(same.text, newest.filename, same.paragraph),
    };
  }
  if (amounts.length === 0) {
    return {
      outcome: 'flag',
      reason: `The request says ${fieldName} is ${formatNumber(value)}, but ${newest.filename}, the newest draft, does not mention any amount.`,
    };
  }
  const distinct = [...new Map(amounts.map((a) => [a.value, a])).values()].slice(0, SHOWN);
  return {
    outcome: 'flag',
    reason: `The request says ${fieldName} is ${formatNumber(value)}, but ${newest.filename}, the newest draft, mentions ${andList(distinct.map((a) => formatNumber(a.value)))} instead.`,
    evidence: evidenceList(distinct.map((a) => located(a.text, newest.filename, a.paragraph))),
  };
};
