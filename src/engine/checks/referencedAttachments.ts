/**
 * C-12 Referenced schedules attached (FR-069, added 9 Dec): every schedule, exhibit, annex or
 * appendix the newest draft refers to by number or letter ("Schedule 2", "Exhibit B") is either
 * attached, with its name in a filename, or included in the draft as its own heading.
 *
 * Rule-based and deterministic: a reference is a label from the check's list (any case) followed
 * by a number (2, 10, 3A), one or two capital letters (B, AA) or a Roman numeral (IV). A heading
 * is a short paragraph (≤ 80 characters, not ending in a full stop) that starts with the reference.
 */
import type { CheckFn, DocumentText, IssueSnapshot } from '../types';
import { evidenceList, located, readableDocuments } from './documents';
import { quotedList } from './text';

/** Numbers (optionally with one letter), 1–2 capital letters, or Roman numerals. */
const IDENTIFIER = '(\\d{1,3}[A-Za-z]?|[A-Z]{1,2}|[IVX]{1,5})';
const HEADING_MAX = 80;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The label matched in any case, without making the identifier case-insensitive. */
function caseless(label: string): string {
  return [...label]
    .map((c) => (/[a-z]/i.test(c) ? `[${c.toLowerCase()}${c.toUpperCase()}]` : escape(c)))
    .join('')
    .replace(/\s+/g, '\\s+');
}

export interface Reference {
  /** "Schedule 2": the label as configured, then the identifier as written. */
  name: string;
  label: string;
  id: string;
  /** As written in the draft, for evidence. */
  text: string;
  /** 1-based paragraph of the first mention. */
  paragraph: number;
}

/** References in the draft, in order of first mention, one per name (ignoring case). */
export function findReferences(paragraphs: readonly string[], labels: readonly string[]): Reference[] {
  const found = new Map<string, Reference>();
  for (const [index, paragraph] of paragraphs.entries()) {
    const hits: { at: number; ref: Reference }[] = [];
    for (const label of labels) {
      const pattern = new RegExp(`(?<![A-Za-z])(${caseless(label)})\\s+${IDENTIFIER}(?![A-Za-z0-9])`, 'g');
      for (const match of paragraph.matchAll(pattern)) {
        const id = match[2] as string;
        hits.push({
          at: match.index ?? 0,
          ref: { name: `${label} ${id}`, label, id, text: match[0], paragraph: index + 1 },
        });
      }
    }
    for (const { ref } of hits.sort((a, b) => a.at - b.at)) {
      const key = ref.name.toLowerCase();
      if (!found.has(key)) found.set(key, ref);
    }
  }
  return [...found.values()];
}

/** "Schedule_2 - Fees.PDF" → "schedule 2 fees pdf". */
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** True when a filename names the reference: "Schedule_2.pdf", "schedule2-fees.docx". */
function inFilename(ref: Reference, filename: string): boolean {
  const pattern = new RegExp(`(^| )${escape(words(ref.label))} ?${escape(words(ref.id))}( |$)`);
  return pattern.test(words(filename));
}

/** True when the draft has the reference as a heading of its own, e.g. "SCHEDULE 2 – FEES". */
function asHeading(ref: Reference, labels: readonly string[], doc: DocumentText): boolean {
  return doc.paragraphs.some((p) => {
    const text = p.trim();
    if (text.length > HEADING_MAX || text.endsWith('.')) return false;
    const first = findReferences([text], labels)[0];
    return !!first && text.startsWith(first.text) && first.name.toLowerCase() === ref.name.toLowerCase();
  });
}

function andList(names: readonly string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export function missingReferences(
  newest: DocumentText,
  labels: readonly string[],
  snapshot: Pick<IssueSnapshot, 'attachments'>,
): { references: Reference[]; missing: Reference[] } {
  const references = findReferences(newest.paragraphs, labels);
  const missing = references.filter(
    (ref) =>
      !snapshot.attachments.some((a) => inFilename(ref, a.filename)) &&
      !asHeading(ref, labels, newest),
  );
  return { references, missing };
}

export const referencedAttachments: CheckFn<'referencedAttachments'> = (config, { snapshot }) => {
  const docs = readableDocuments(snapshot);
  if (!Array.isArray(docs)) return docs;
  const newest = docs[0];
  if (!newest) return { outcome: 'na', reason: 'No .docx draft is attached.' };

  const labels = config.params.labels.map((l) => l.trim()).filter((l) => l !== '');
  const { references, missing } = missingReferences(newest, labels, snapshot);
  if (references.length === 0) {
    return {
      outcome: 'na',
      reason: `${newest.filename}, the newest draft, does not refer to any ${quotedList(labels.map((l) => l.toLowerCase()))} by number or letter.`,
    };
  }
  if (missing.length === 0) {
    return {
      outcome: 'pass',
      reason: `Everything ${newest.filename} refers to is attached or included: ${andList(references.map((r) => r.name))}.`,
    };
  }
  const them = missing.length === 1 ? 'it' : 'them';
  return {
    outcome: 'flag',
    reason: `${newest.filename} refers to ${andList(missing.map((r) => r.name))}, but no attachment has ${them} in its filename and the draft does not include ${them}.`,
    evidence: evidenceList(missing.map((r) => located(r.text, newest.filename, r.paragraph))),
  };
};
