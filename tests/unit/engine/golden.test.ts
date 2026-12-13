/**
 * Golden results (contracts/engine.md "Golden fixtures", SC-004) using the real registry.
 */
import { describe, expect, it } from 'vitest';
import { evaluate } from '../../../src/engine/evaluate';
import type { EvaluateOutput, IssueSnapshot, PresetId } from '../../../src/engine/types';
import { DEFAULT_PLACEHOLDER_PATTERNS } from '../../../src/engine/types';
import { golden, presetDefinition } from './fixtures';

function run(snapshot: IssueSnapshot, presetId: PresetId, privacyMode = false): EvaluateOutput {
  return evaluate({
    snapshot,
    definition: presetDefinition(presetId, snapshot.requestTypeId ?? ''),
    settings: { privacyMode, placeholderPatterns: [...DEFAULT_PLACEHOLDER_PATTERNS] },
    overrides: [],
  });
}

const flagged = (result: EvaluateOutput) =>
  result.outcomes.filter((o) => o.outcome === 'flag').map((o) => o.checkId);

function expectWellFormed(result: EvaluateOutput) {
  for (const outcome of result.outcomes) {
    expect(outcome.reason.trim(), `${outcome.checkId} reason`).not.toBe('');
    if (outcome.outcome === 'flag') {
      expect(outcome.owedBy, `${outcome.checkId} owedBy`).not.toBeNull();
      expect(outcome.fixHint?.trim(), `${outcome.checkId} fixHint`).toBeTruthy();
    }
  }
}

describe('golden fixtures', () => {
  it('LEGAL-13 (NDA, complete) is ready with no flags', () => {
    const result = run(golden.legal13(), 'nda');
    expect(result.overall).toBe('ready');
    expect(result.flagCount).toBe(0);
    expectWellFormed(result);
  });

  it('LEGAL-14 (employment, due yesterday, no assignee) needs attention: deadline and reviewer', () => {
    const result = run(golden.legal14(), 'employment');
    expect(result.overall).toBe('attention');
    expect(result.flagCount).toBe(2);
    expect(flagged(result)).toEqual(['reviewer', 'deadline']);
    expectWellFormed(result);
  });

  it('LEGAL-12 (vendor) flags the signed quote and the finance approval', () => {
    const result = run(golden.legal12(), 'vendor');
    expect(result.overall).toBe('attention');
    expect(flagged(result)).toEqual(expect.arrayContaining(['signed-quote', 'finance-approval']));
    const byId = Object.fromEntries(result.outcomes.map((o) => [o.checkId, o]));
    expect(byId['signed-quote']).toMatchObject({ owedBy: 'Requester' });
    expect(byId['finance-approval']).toMatchObject({ owedBy: 'Approver' });
    expectWellFormed(result);
  });

  it('LEGAL-12 is attention with flagCount 7: the three paperwork flags and four from the site (FR-089)', () => {
    const result = run(golden.legal12(), 'vendor');
    expect(result.overall).toBe('attention');
    expect(result.flagCount).toBe(7);
    expect(flagged(result)).toEqual([
      'signed-quote',
      'finance-approval',
      'placeholders',
      'other-deal-names',
      'value-in-draft',
      'earlier-nda',
      'linked-work',
    ]);
    const byId = Object.fromEntries(result.outcomes.map((o) => [o.checkId, o]));
    expect(byId['other-deal-names']?.reason).toContain('Globex Corporation');
    expect(byId['value-in-draft']?.reason).toMatch(/150,000/);
    expect(byId['earlier-nda']?.reason).toContain('LEGAL-9');
    expect(byId['linked-work']?.reason).toContain('PROC-7');
    // No approval recorded yet, so there is no one to check; history is information only.
    expect(byId['approver-authority']?.outcome).toBe('na');
    expect(byId['counterparty-history']).toMatchObject({ outcome: 'pass', info: true });
    const placeholders = result.outcomes.find((o) => o.checkId === 'placeholders');
    expect(placeholders).toMatchObject({
      owedBy: 'Preparer',
      evidence: '"[VENDOR]" in Draft_v3.docx ¶14',
    });
    expect(result.outcomes.find((o) => o.checkId === 'party-name')?.outcome).toBe('pass');
  });

  it('LEGAL-12 in privacy mode (documents null) has 4 flags and the draft checks N/A', () => {
    const snapshot = {
      ...golden.legal12(),
      documents: null,
      dataRead: golden.legal12().dataRead.filter((d) => d !== 'documentText'),
    };
    const result = run(snapshot, 'vendor', true);
    expect(result.flagCount).toBe(4);
    expect(flagged(result)).toEqual(['signed-quote', 'finance-approval', 'earlier-nda', 'linked-work']);
    expect(result.privacyMode).toBe(true);
    expect(result.dataRead).not.toContain('documentText');
    const byId = Object.fromEntries(result.outcomes.map((o) => [o.checkId, o]));
    expect(byId.placeholders).toMatchObject({
      outcome: 'na',
      reason: 'Privacy mode is on, so document text was not read.',
    });
    expect(byId['party-name']?.outcome).toBe('na');
    expect(byId['other-deal-names']?.outcome).toBe('na');
    expect(byId['value-in-draft']?.outcome).toBe('na');
  });

  it('LEGAL-13 and LEGAL-14 drafts pass the document checks', () => {
    for (const [snapshot, preset] of [
      [golden.legal13(), 'nda'],
      [golden.legal14(), 'employment'],
    ] as const) {
      const result = run(snapshot, preset);
      for (const id of ['placeholders', 'party-name']) {
        expect(result.outcomes.find((o) => o.checkId === id)?.outcome, id).toBe('pass');
      }
    }
  });

  it.each([
    ['LEGAL-12', () => golden.legal12(), 'vendor'],
    ['LEGAL-13', () => golden.legal13(), 'nda'],
    ['LEGAL-14', () => golden.legal14(), 'employment'],
  ] as const)('%s gives identical results on 10 runs (SC-002)', (_name, snapshot, presetId) => {
    const runs = Array.from({ length: 10 }, () => run(snapshot(), presetId));
    for (const r of runs) expect(r).toStrictEqual(runs[0]);
  });
});
