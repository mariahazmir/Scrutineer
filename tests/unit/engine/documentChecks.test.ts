/** T075: placeholderScan and partyNameMatch (contracts/engine.md, data-model.md CheckOutcome.evidence). */
import { describe, expect, it } from 'vitest';
import { PRIVACY_REASON } from '../../../src/engine/checks/documents';
import { partyNameMatch } from '../../../src/engine/checks/partyNameMatch';
import { placeholderScan } from '../../../src/engine/checks/placeholderScan';
import type { DocumentText, IssueSnapshot } from '../../../src/engine/types';
import { DEFAULT_PLACEHOLDER_PATTERNS, EVIDENCE_MAX } from '../../../src/engine/types';
import { attachment, config, ctx } from './checkHarness';

const scan = config('placeholderScan', {});
const party = config('partyNameMatch', { fieldId: 'customfield_1' });

function doc(filename: string, paragraphs: string[], id = filename): DocumentText {
  return { attachmentId: id, filename, paragraphs };
}

/** A snapshot whose attachments match its documents, oldest first by `created`. */
function withDocs(docs: DocumentText[], extra: Partial<IssueSnapshot> = {}) {
  return {
    attachments: docs.map((d, i) => attachment(d.filename, `2026-12-0${i + 1}T09:00:00.000+0800`, d.attachmentId)),
    documents: docs,
    dataRead: ['fields', 'attachmentMeta', 'documentText'] as IssueSnapshot['dataRead'],
    ...extra,
  };
}

describe('placeholderScan (C-8, FR-017)', () => {
  it('flags "[VENDOR]" with its file and paragraph', () => {
    const draft = doc('Draft_v3.docx', ['Intro.', 'Notices go to [VENDOR] at its office.']);
    const result = placeholderScan(scan, ctx(withDocs([draft])));
    expect(result.outcome).toBe('flag');
    expect(result.reason).toBe('Placeholder "[VENDOR]" is still in Draft_v3.docx, paragraph 2.');
    expect(result.evidence).toBe('"[VENDOR]" in Draft_v3.docx ¶2');
  });

  it('uses every default pattern from Settings.placeholderPatterns', () => {
    const draft = doc('d.docx', ['Start XX/XX/XXXX.', 'Price TBC.', 'Name [CLIENT NAME].']);
    const result = placeholderScan(scan, ctx(withDocs([draft])));
    expect(result.evidence).toBe(
      '"XX/XX/XXXX" in d.docx ¶1; "TBC" in d.docx ¶2; "[CLIENT NAME]" in d.docx ¶3',
    );
    expect(result.reason).toBe(
      '3 placeholders are still in the draft. The first is "XX/XX/XXXX" in d.docx, paragraph 1.',
    );
  });

  it('does not treat ordinary text as a placeholder', () => {
    const draft = doc('d.docx', ['See clause [1] and Schedule 2.', 'TBCs are fine inside words.']);
    expect(placeholderScan(scan, ctx(withDocs([draft]))).outcome).toBe('pass');
  });

  it('adds the check’s extraPatterns to the settings patterns', () => {
    const check = config('placeholderScan', { extraPatterns: ['\\?\\?\\?'] });
    const draft = doc('d.docx', ['Amount ??? only.']);
    const result = placeholderScan(check, ctx(withDocs([draft])));
    expect(result.evidence).toBe('"???" in d.docx ¶1');
  });

  it('uses the configured patterns, not the defaults', () => {
    const draft = doc('d.docx', ['Price TBC.']);
    const context = ctx(withDocs([draft]));
    context.settings = { ...context.settings, placeholderPatterns: ['<<[a-z]+>>'] };
    expect(placeholderScan(scan, context).outcome).toBe('pass');
  });

  it('counts one placeholder once when two patterns overlap', () => {
    const draft = doc('d.docx', ['Price [TBC].']);
    const result = placeholderScan(scan, ctx(withDocs([draft])));
    expect(result.evidence).toBe('"[TBC]" in d.docx ¶1');
  });

  it('shows at most 5 matches in the evidence, then "+n more"', () => {
    const draft = doc('d.docx', Array.from({ length: 8 }, (_, i) => `Clause ${i + 1}: [PARTY].`));
    const result = placeholderScan(scan, ctx(withDocs([draft])));
    expect(result.evidence).toBe(
      '"[PARTY]" in d.docx ¶1; "[PARTY]" in d.docx ¶2; "[PARTY]" in d.docx ¶3; ' +
        '"[PARTY]" in d.docx ¶4; "[PARTY]" in d.docx ¶5; +3 more',
    );
    expect(result.reason).toMatch(/^8 placeholders/);
  });

  it('keeps the evidence within 200 characters, cutting the last match with "…"', () => {
    const long = 'Very_long_attachment_name_for_a_contract_draft_v12.docx';
    const tag = `[${'A'.repeat(38)}]`;
    const draft = doc(long, Array.from({ length: 6 }, () => `x ${tag} y`));
    const evidence = placeholderScan(scan, ctx(withDocs([draft]))).evidence ?? '';
    expect(evidence.length).toBeLessThanOrEqual(EVIDENCE_MAX);
    // The first match fits; the second is cut short; the other 4 are counted, not shown.
    expect(evidence.startsWith(`"${tag}" in ${long} ¶1; "[`)).toBe(true);
    expect(evidence).toMatch(/…; \+4 more$/);
  });

  it('shortens a matched snippet to 40 characters', () => {
    const check = config('placeholderScan', { extraPatterns: ['\\{[a-z]+\\}'] });
    const draft = doc('d.docx', [`{${'a'.repeat(60)}}`]);
    const evidence = placeholderScan(check, ctx(withDocs([draft]))).evidence ?? '';
    const snippet = /^"([^"]*)"/.exec(evidence)?.[1] ?? '';
    expect(snippet.length).toBe(40);
    expect(snippet.endsWith('…')).toBe(true);
  });

  it('scans every document, newest first', () => {
    const older = doc('v1.docx', ['[OLD]'], 'a1');
    const newer = doc('v2.docx', ['[NEW]'], 'a2');
    const result = placeholderScan(scan, ctx(withDocs([older, newer])));
    expect(result.evidence).toBe('"[NEW]" in v2.docx ¶1; "[OLD]" in v1.docx ¶1');
  });

  it('passes when no pattern matches, naming the files read', () => {
    const result = placeholderScan(scan, ctx(withDocs([doc('NDA.docx', ['All filled in.'])])));
    expect(result).toEqual({ outcome: 'pass', reason: 'No placeholder text in NDA.docx.' });
  });

  it('mentions files it could not read', () => {
    const result = placeholderScan(
      scan,
      ctx(
        withDocs([doc('NDA.docx', ['Fine.'])], {
          skippedDocuments: [
            { attachmentId: 'x', filename: 'old.docx', reason: 'The file is password-protected.' },
          ],
        }),
      ),
    );
    expect(result.outcome).toBe('pass');
    expect(result.reason).toBe(
      'No placeholder text in NDA.docx. Not read: old.docx (The file is password-protected.)',
    );
  });

  it('is N/A when no .docx is attached', () => {
    expect(placeholderScan(scan, ctx({ documents: [] }))).toEqual({
      outcome: 'na',
      reason: 'No .docx draft is attached.',
    });
  });

  it('cannot verify when every .docx was skipped', () => {
    const result = placeholderScan(
      scan,
      ctx({
        documents: [],
        skippedDocuments: [
          { attachmentId: 'x', filename: 'Draft.docx', reason: 'The file could not be opened as a .docx.' },
        ],
      }),
    );
    expect(result.outcome).toBe('flag');
    expect(result.reason).toBe(
      'Could not verify: Draft.docx could not be read (The file could not be opened as a .docx.)',
    );
  });

  it('is N/A in privacy mode, with the exact reason from guarantee 6', () => {
    expect(placeholderScan(scan, ctx({ documents: null }, true))).toEqual({
      outcome: 'na',
      reason: 'Privacy mode is on, so document text was not read.',
    });
    expect(PRIVACY_REASON).toBe('Privacy mode is on, so document text was not read.');
  });

  it('has the patterns data-model.md lists as defaults', () => {
    expect(DEFAULT_PLACEHOLDER_PATTERNS).toEqual(['\\[[A-Z][A-Z0-9 _-]{1,40}\\]', 'XX/XX/XXXX', '\\bTBC\\b']);
  });
});

describe('partyNameMatch (C-9, FR-018)', () => {
  const fields = (value: unknown) => ({ fields: { customfield_1: value } });

  it('passes when the name appears in the newest draft, with its paragraph', () => {
    const draft = doc('Draft_v3.docx', ['Title', 'Between Example Co Limited and Acme Ltd.']);
    const result = partyNameMatch(party, ctx({ ...withDocs([draft]), ...fields('Acme Ltd') }));
    expect(result).toEqual({
      outcome: 'pass',
      reason: '"Acme Ltd" appears in Draft_v3.docx.',
      evidence: '"Acme Ltd" in Draft_v3.docx ¶2',
    });
  });

  it('normalises case, punctuation and spacing on both sides', () => {
    const draft = doc('d.docx', ['Made with ACME   LTD, a company.']);
    const result = partyNameMatch(party, ctx({ ...withDocs([draft]), ...fields(' Acme Ltd. ') }));
    expect(result.outcome).toBe('pass');
  });

  it('reads option and user objects by their text', () => {
    const draft = doc('d.docx', ['Party: Globex Corporation']);
    const result = partyNameMatch(
      party,
      ctx({ ...withDocs([draft]), ...fields({ value: 'Globex Corporation' }) }),
    );
    expect(result.outcome).toBe('pass');
  });

  it('flags when the name is not in the newest draft, even if an older one has it', () => {
    const older = doc('v1.docx', ['Acme Ltd'], 'a1');
    const newer = doc('v2.docx', ['Acme Limited'], 'a2');
    const result = partyNameMatch(party, ctx({ ...withDocs([older, newer]), ...fields('Acme Ltd') }));
    expect(result).toEqual({
      outcome: 'flag',
      reason: '"Acme Ltd" does not appear in v2.docx, the newest draft.',
    });
  });

  it('is N/A when the field is empty', () => {
    const result = partyNameMatch(party, ctx({ ...withDocs([doc('d.docx', ['x'])]), ...fields('') }));
    expect(result).toEqual({
      outcome: 'na',
      reason: 'The party name field is empty, so there is nothing to compare.',
    });
  });

  it('is N/A when no .docx is attached', () => {
    expect(partyNameMatch(party, ctx({ documents: [], ...fields('Acme') })).outcome).toBe('na');
  });

  it('cannot verify when every .docx was skipped', () => {
    const result = partyNameMatch(
      party,
      ctx({
        documents: [],
        skippedDocuments: [{ attachmentId: 'x', filename: 'D.docx', reason: 'Larger than 10 MB.' }],
        ...fields('Acme'),
      }),
    );
    expect(result.outcome).toBe('flag');
    expect(result.reason).toBe('Could not verify: D.docx could not be read (Larger than 10 MB.)');
  });

  it('is N/A in privacy mode', () => {
    expect(partyNameMatch(party, ctx({ documents: null, ...fields('Acme') }, true))).toEqual({
      outcome: 'na',
      reason: PRIVACY_REASON,
    });
  });
});
