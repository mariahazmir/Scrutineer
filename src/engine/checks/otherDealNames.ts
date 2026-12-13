/**
 * Other deals' names (FR-073): the newest draft mentions the counterparty of another request in
 * the legal project, which usually means it was copied from that deal. Names of 4 characters or
 * fewer, and names that contain or are contained in this request's counterparty, are ignored.
 */
import { normaliseName } from '../normalise';
import type { CheckFn, OtherRequest } from '../types';
import { ANOTHER_REQUEST, EMPTY_COUNTERPARTY, counterpartyOf, unreadable } from './context';
import { NO_DOCX_REASON, evidenceList, located, readableDocuments } from './documents';
import { andList, plural } from './text';

const MIN_NAME = 5;

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const otherDealNames: CheckFn<'otherDealNames'> = (config, { snapshot }) => {
  const docs = readableDocuments(snapshot);
  if (!Array.isArray(docs)) return docs;
  const newest = docs[0];
  if (!newest) return { outcome: 'na', reason: NO_DOCX_REASON };

  const own = counterpartyOf(snapshot, config.params.counterpartyFieldId);
  if (own.key === '') return EMPTY_COUNTERPARTY;

  const others = snapshot.context?.otherRequests;
  if (!others) return unreadable('Other requests in the project');

  // One entry per name, from the newest request that has it (others are newest first).
  const names = new Map<string, OtherRequest>();
  for (const r of others) {
    if (r.key === snapshot.issueKey) continue;
    const name = normaliseName(r.counterparty);
    if (name.length < MIN_NAME || name.includes(own.key) || own.key.includes(name)) continue;
    if (!names.has(name)) names.set(name, r);
  }

  const hits: { request: OtherRequest; paragraph: number }[] = [];
  for (const [name, request] of names) {
    const pattern = new RegExp(`(^|[^a-z0-9])${escape(name)}([^a-z0-9]|$)`);
    const paragraph = newest.paragraphs.findIndex((p) => pattern.test(normaliseName(p)));
    if (paragraph >= 0) hits.push({ request, paragraph: paragraph + 1 });
  }

  if (hits.length === 0) {
    return {
      outcome: 'pass',
      reason: `${newest.filename} names no other deal's counterparty (compared with ${plural(names.size, 'name')} from other requests).`,
    };
  }
  hits.sort((a, b) => a.paragraph - b.paragraph);
  const described = hits.map((h) => `"${h.request.counterparty}", the counterparty on ${h.request.key}`);
  const one = hits.length === 1;
  return {
    outcome: 'flag',
    refs: hits.map((h) => ({ key: h.request.key, detail: h.request.counterparty })),
    redacted: {
      reason: one
        ? `${newest.filename} mentions the counterparty of ${ANOTHER_REQUEST}. It may have been copied from that deal.`
        : `${newest.filename} mentions the counterparties of ${hits.length} other requests in this project. It may have been copied from those deals.`,
      evidence: evidenceList([...new Set(hits.map((h) => `${newest.filename} ¶${h.paragraph}`))]),
    },
    reason: `${newest.filename} mentions ${andList(described)}. It may have been copied from that deal.`,
    evidence: evidenceList(
      hits.map((h) => `${located(h.request.counterparty, newest.filename, h.paragraph)} (${h.request.key})`),
    ),
  };
};
