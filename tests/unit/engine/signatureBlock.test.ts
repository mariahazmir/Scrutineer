/** T090: signatureBlock (FR-019, contracts/engine.md). */
import { describe, expect, it } from 'vitest';
import { PRIVACY_REASON } from '../../../src/engine/checks/documents';
import { signatureBlock } from '../../../src/engine/checks/signatureBlock';
import type { DocumentText, IssueSnapshot } from '../../../src/engine/types';
import { attachment, config, ctx } from './checkHarness';

const check = config('signatureBlock', {
  markers: ['signature', 'signed by', 'signed for and on behalf of', 'executed by'],
});

function doc(filename: string, paragraphs: string[]): DocumentText {
  return { attachmentId: filename, filename, paragraphs };
}

function withDocs(docs: DocumentText[], extra: Partial<IssueSnapshot> = {}) {
  return {
    attachments: docs.map((d, i) => attachment(d.filename, `2026-12-0${i + 1}T09:00:00.000+0800`)),
    documents: docs,
    ...extra,
  };
}

describe('signatureBlock (FR-019)', () => {
  it('passes when a marker is in the newest draft, ignoring case, with its paragraph', () => {
    const result = signatureBlock(check, ctx(withDocs([doc('d.docx', ['Terms.', 'SIGNED BY the parties'])])));
    expect(result).toEqual({
      outcome: 'pass',
      reason: 'd.docx has a signature block.',
      evidence: '"signed by" in d.docx ¶2',
    });
  });

  it('finds the UK form used by the demo drafts', () => {
    const draft = doc('Draft_v3.docx', ['Terms.', 'Signed for and on behalf of Acme Ltd']);
    expect(signatureBlock(check, ctx(withDocs([draft]))).evidence).toBe(
      '"signed for and on behalf of" in Draft_v3.docx ¶2',
    );
  });

  it('flags when the newest draft has no marker, even if an older one does', () => {
    const old = doc('v1.docx', ['Signature: ______']);
    const newest = doc('v2.docx', ['Terms only.']);
    const result = signatureBlock(check, ctx(withDocs([old, newest])));
    expect(result.outcome).toBe('flag');
    expect(result.reason).toBe(
      'No signature block found in v2.docx, the newest draft: it does not contain "signature", "signed by", "signed for and on behalf of" or "executed by".',
    );
  });

  it('is N/A in privacy mode and with no .docx', () => {
    expect(signatureBlock(check, ctx({ documents: null }, true))).toEqual({ outcome: 'na', reason: PRIVACY_REASON });
    expect(signatureBlock(check, ctx({ documents: [] })).outcome).toBe('na');
  });

  it('cannot verify when every draft was unreadable', () => {
    const result = signatureBlock(
      check,
      ctx({ documents: [], skippedDocuments: [{ attachmentId: 'a', filename: 'x.docx', reason: 'too large' }] }),
    );
    expect(result.outcome).toBe('flag');
    expect(result.reason).toMatch(/^Could not verify:/);
  });
});
