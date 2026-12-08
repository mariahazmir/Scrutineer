/** C-10 Signature block present (FR-019, stretch): the newest draft has a signature section. */
import type { CheckFn } from '../types';
import { located, readableDocuments } from './documents';
import { quotedList } from './text';

export const signatureBlock: CheckFn<'signatureBlock'> = (config, { snapshot }) => {
  const docs = readableDocuments(snapshot);
  if (!Array.isArray(docs)) return docs;
  const newest = docs[0];
  if (!newest) return { outcome: 'na', reason: 'No .docx draft is attached.' };

  const markers = config.params.markers.map((m) => m.trim()).filter((m) => m !== '');
  for (const [index, paragraph] of newest.paragraphs.entries()) {
    const text = paragraph.toLowerCase();
    const marker = markers.find((m) => text.includes(m.toLowerCase()));
    if (marker) {
      return {
        outcome: 'pass',
        reason: `${newest.filename} has a signature block.`,
        evidence: located(marker, newest.filename, index + 1),
      };
    }
  }
  return {
    outcome: 'flag',
    reason: `No signature block found in ${newest.filename}, the newest draft: it does not contain ${quotedList(markers)}.`,
  };
};
