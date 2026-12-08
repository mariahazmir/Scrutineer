/** referencedAttachments (FR-021): schedules the draft refers to are attached or included. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { extractParagraphs } from '../../../src/docx/extract';
import { PRIVACY_REASON } from '../../../src/engine/checks/documents';
import { findReferences, referencedAttachments } from '../../../src/engine/checks/referencedAttachments';
import type { DocumentText, IssueSnapshot } from '../../../src/engine/types';
import { attachment, config, ctx } from './checkHarness';

const LABELS = ['Schedule', 'Exhibit', 'Annex', 'Appendix', 'Attachment'];
const check = config('referencedAttachments', { labels: LABELS });

function doc(filename: string, paragraphs: string[]): DocumentText {
  return { attachmentId: filename, filename, paragraphs };
}

/** The draft plus any other attached files (by name). */
function withDraft(draft: DocumentText, others: string[] = [], extra: Partial<IssueSnapshot> = {}) {
  return {
    attachments: [
      attachment(draft.filename, '2026-12-01T09:00:00.000+0800'),
      ...others.map((f) => attachment(f, '2026-12-01T08:00:00.000+0800')),
    ],
    documents: [draft],
    ...extra,
  };
}

describe('findReferences', () => {
  it('finds numbers, letters and Roman numerals after a label, in any case, once each', () => {
    const refs = findReferences(
      ['See Schedule 2 and EXHIBIT B.', 'schedule 2 again, Annex IV, Appendix 3A, Attachment AA.'],
      LABELS,
    );
    expect(refs.map((r) => [r.name, r.paragraph])).toEqual([
      ['Schedule 2', 1],
      ['Exhibit B', 1],
      ['Annex IV', 2],
      ['Appendix 3A', 2],
      ['Attachment AA', 2],
    ]);
  });

  it('ignores labels without an identifier and words that only start like one', () => {
    expect(findReferences(['The schedule to this agreement', 'Exhibits are listed', 'Scheduled 2 days'], LABELS)).toEqual([]);
  });
});

describe('referencedAttachments (FR-021)', () => {
  it('flags each reference that is neither attached nor in the draft, with where it is mentioned', () => {
    const draft = doc('Draft_v3.docx', ['Agreement', 'Services in Schedule 1.', 'Fees in Schedule 2.']);
    expect(referencedAttachments(check, ctx(withDraft(draft)))).toEqual({
      outcome: 'flag',
      reason:
        'Draft_v3.docx refers to Schedule 1 and Schedule 2, but no attachment has them in its filename and the draft does not include them.',
      evidence: '"Schedule 1" in Draft_v3.docx ¶2; "Schedule 2" in Draft_v3.docx ¶3',
    });
  });

  it('passes when each one is attached under a matching filename', () => {
    const draft = doc('Draft.docx', ['Fees in Schedule 2 and pricing in Exhibit B.']);
    const result = referencedAttachments(check, ctx(withDraft(draft, ['schedule_2-fees.PDF', 'ExhibitB.xlsx'])));
    expect(result).toEqual({
      outcome: 'pass',
      reason: 'Everything Draft.docx refers to is attached or included: Schedule 2 and Exhibit B.',
    });
  });

  it('does not count a different number in a filename', () => {
    const draft = doc('Draft.docx', ['Fees in Schedule 1.']);
    const result = referencedAttachments(check, ctx(withDraft(draft, ['Schedule_10.pdf', 'Schedule 12.pdf'])));
    expect(result.outcome).toBe('flag');
    expect(result.reason).toContain('refers to Schedule 1, but no attachment has it');
  });

  it('passes when the draft includes the schedule as its own heading', () => {
    const draft = doc('Draft.docx', ['Fees in Schedule 2.', 'SCHEDULE 2 – FEES', 'Item one costs 10.']);
    expect(referencedAttachments(check, ctx(withDraft(draft))).outcome).toBe('pass');
  });

  it('does not take a sentence that starts with the reference for a heading', () => {
    const draft = doc('Draft.docx', ['Schedule 2 sets out the fees payable by the Customer.']);
    expect(referencedAttachments(check, ctx(withDraft(draft))).outcome).toBe('flag');
  });

  it('reads only the newest draft', () => {
    const old = doc('v1.docx', ['See Schedule 9.']);
    const newest = doc('v2.docx', ['No references here.']);
    const snapshot = {
      attachments: [attachment('v1.docx', '2026-12-01T09:00:00.000+0800'), attachment('v2.docx', '2026-12-02T09:00:00.000+0800')],
      documents: [old, newest],
    };
    expect(referencedAttachments(check, ctx(snapshot))).toEqual({
      outcome: 'na',
      reason:
        'v2.docx, the newest draft, does not refer to any "schedule", "exhibit", "annex", "appendix" or "attachment" by number or letter.',
    });
  });

  it('uses only the labels configured', () => {
    const draft = doc('Draft.docx', ['See Exhibit B.']);
    const onlySchedules = config('referencedAttachments', { labels: ['Schedule'] });
    expect(referencedAttachments(onlySchedules, ctx(withDraft(draft))).outcome).toBe('na');
  });

  it('is N/A in privacy mode and with no .docx, and cannot verify an unreadable draft', () => {
    expect(referencedAttachments(check, ctx({ documents: null }, true))).toEqual({ outcome: 'na', reason: PRIVACY_REASON });
    expect(referencedAttachments(check, ctx({ documents: [] })).outcome).toBe('na');
    const skipped = ctx({ documents: [], skippedDocuments: [{ attachmentId: 'a', filename: 'x.docx', reason: 'too large' }] });
    expect(referencedAttachments(check, skipped).reason).toMatch(/^Could not verify:/);
  });

  it('catches both schedules in the demo draft, Draft_v3.docx', () => {
    const paragraphs = extractParagraphs(new Uint8Array(readFileSync('tests/fixtures/docs/Draft_v3.docx')));
    const result = referencedAttachments(check, ctx(withDraft(doc('Draft_v3.docx', paragraphs))));
    expect(result.outcome).toBe('flag');
    expect(result.reason).toContain('refers to Schedule 1 and Schedule 2');
  });

  it('gives the same result every time (Constitution III)', () => {
    const draft = doc('Draft.docx', ['Schedule 1, Exhibit A and Annex II.']);
    const runs = Array.from({ length: 10 }, () => JSON.stringify(referencedAttachments(check, ctx(withDraft(draft)))));
    expect(new Set(runs).size).toBe(1);
  });
});
