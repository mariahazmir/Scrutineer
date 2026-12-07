/**
 * Shared rules for the document checks (C-8..C-10): privacy mode, missing or unreadable drafts,
 * newest-first order and the evidence format (data-model.md CheckOutcome.evidence).
 */
import type { CheckEvaluation, DocumentText, IssueSnapshot } from '../types';
import { EVIDENCE_MAX } from '../types';
import { compare, COULD_NOT_VERIFY } from './text';

/** contracts/engine.md guarantee 6, word for word. */
export const PRIVACY_REASON = 'Privacy mode is on, so document text was not read.';
export const NO_DOCX_REASON = 'No .docx draft is attached.';
/** Longest matched text kept as evidence (research R8). */
export const SNIPPET_MAX = 40;
const EVIDENCE_SHOWN = 5;

/** `"a.docx (reason)", "b.docx (reason)"` for skipped files. */
function skippedList(snapshot: IssueSnapshot): string {
  return snapshot.skippedDocuments.map((s) => `${s.filename} (${s.reason})`).join(', ');
}

/** Note to append to a reason when some drafts could not be read, else "". */
export function skippedNote(snapshot: IssueSnapshot): string {
  return snapshot.skippedDocuments.length > 0 ? ` Not read: ${skippedList(snapshot)}` : '';
}

/**
 * The documents to read, newest first, or the outcome to return instead: N/A in privacy mode
 * or with no .docx, "Could not verify" when every .docx was skipped.
 */
export function readableDocuments(snapshot: IssueSnapshot): DocumentText[] | CheckEvaluation {
  if (snapshot.documents === null) return { outcome: 'na', reason: PRIVACY_REASON };
  if (snapshot.documents.length === 0) {
    if (snapshot.skippedDocuments.length === 0) return { outcome: 'na', reason: NO_DOCX_REASON };
    const files = snapshot.skippedDocuments
      .map((s) => `${s.filename} could not be read (${s.reason})`)
      .join('; ');
    return { outcome: 'flag', reason: `${COULD_NOT_VERIFY} ${files}` };
  }
  return newestFirst(snapshot.documents, snapshot);
}

/** By the attachment's `created`, newest first; filename breaks ties so order is stable. */
export function newestFirst(documents: readonly DocumentText[], snapshot: IssueSnapshot) {
  const created = new Map(snapshot.attachments.map((a) => [a.id, a.created]));
  return [...documents].sort(
    (a, b) =>
      compare(created.get(b.attachmentId) ?? '', created.get(a.attachmentId) ?? '') ||
      compare(a.filename, b.filename),
  );
}

export function snippet(text: string): string {
  return text.length <= SNIPPET_MAX ? text : `${text.slice(0, SNIPPET_MAX - 1)}…`;
}

/** `"[VENDOR]" in Draft_v3.docx ¶14` */
export function located(text: string, filename: string, paragraph: number): string {
  return `"${snippet(text)}" in ${filename} ¶${paragraph}`;
}

/**
 * Up to 5 items joined with "; ", then "+n more", in at most EVIDENCE_MAX characters. An item
 * that does not fit is cut with "…" and the rest are only counted.
 */
export function evidenceList(items: readonly string[]): string {
  const shown: string[] = [];
  let length = 0;
  for (const [index, item] of items.slice(0, EVIDENCE_SHOWN).entries()) {
    const rest = items.length - index - 1;
    const suffix = rest > 0 ? `; +${rest} more` : '';
    const sep = shown.length > 0 ? 2 : 0;
    const room = EVIDENCE_MAX - length - sep - suffix.length;
    if (item.length <= room) {
      shown.push(item);
      length += sep + item.length;
      continue;
    }
    if (room <= 1) break;
    shown.push(`${item.slice(0, room - 1)}…`);
    return `${shown.join('; ')}${suffix}`;
  }
  const hidden = items.length - shown.length;
  return `${shown.join('; ')}${hidden > 0 ? `; +${hidden} more` : ''}`;
}
