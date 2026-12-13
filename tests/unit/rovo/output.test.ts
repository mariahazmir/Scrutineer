/** T083: shaping results for the Rovo agent (contracts/rovo.md). */
import { describe, expect, it } from 'vitest';
import { ROVO_DISCLAIMER } from '../../../src/contracts/rovo';
import type { CheckConfig, CheckOutcome, ReadinessResult } from '../../../src/engine/types';
import { getPreset, resolvePresetFields } from '../../../src/engine/presets';
import {
  describeCheck,
  rovoError,
  toDefinitionExplanation,
  toRovoOutput,
} from '../../../src/service/format';
import { makeDefinition } from '../engine/builders';
import { fieldMap } from '../engine/fixtures';

function outcome(extra: Partial<CheckOutcome>): CheckOutcome {
  return {
    checkId: 'x',
    type: 'requiredField',
    title: 'X',
    outcome: 'pass',
    reason: 'Fine.',
    owedBy: null,
    fixHint: null,
    info: false,
    ...extra,
  };
}

function result(outcomes: CheckOutcome[], extra: Partial<ReadinessResult> = {}): ReadinessResult {
  const flagCount = outcomes.filter((o) => o.outcome === 'flag' && !o.info).length;
  return {
    issueId: '66402',
    issueKey: 'CLSD-8',
    overall: flagCount > 0 ? 'attention' : 'ready',
    flagCount,
    outcomes,
    runAt: '2026-12-16T02:00:00.000Z',
    trigger: 'agent',
    privacyMode: false,
    definitionVersion: 1,
    dataRead: ['fields', 'attachmentMeta'],
    engineVersion: '0.3.0',
    ...extra,
  };
}

const context = {
  requestType: 'Employment contract',
  lastSavedResultAt: '2026-12-15T10:02:11.000Z',
  names: { 'acc-dana': 'Dana Reviewer' },
};

describe('toRovoOutput', () => {
  const r = result([
    outcome({
      checkId: 'reviewer',
      title: 'Reviewer assigned',
      outcome: 'flag',
      reason: 'Nobody is assigned.',
      owedBy: 'Preparer',
      fixHint: 'Assign the request.',
    }),
    outcome({
      checkId: 'placeholders',
      title: 'No placeholder text',
      outcome: 'flag',
      reason: 'Placeholder "[VENDOR]" is still in Draft.docx, paragraph 14.',
      owedBy: 'Preparer',
      fixHint: 'Replace it.',
      evidence: '"[VENDOR]" in Draft.docx ¶14',
    }),
    outcome({
      checkId: 'finance',
      title: 'Finance approval',
      outcome: 'overridden',
      owedBy: 'Approver',
      override: { by: 'acc-dana', at: '2026-12-15T01:00:00Z', note: 'CFO approved by phone' },
    }),
    outcome({ title: 'Contract value filled in' }),
    outcome({ title: 'Party name matches', outcome: 'na', reason: 'Privacy mode is on.' }),
    outcome({ title: 'Routing', type: 'routingHint', info: true, reason: 'Send to senior counsel.' }),
  ]);

  it('lists flags in order with what, who owes it and how to fix', () => {
    const out = toRovoOutput(r, context);
    expect(out.flags).toEqual([
      { check: 'Reviewer assigned', reason: 'Nobody is assigned.', owedBy: 'Preparer', fix: 'Assign the request.' },
      {
        check: 'No placeholder text',
        reason: 'Placeholder "[VENDOR]" is still in Draft.docx, paragraph 14.',
        owedBy: 'Preparer',
        fix: 'Replace it.',
        evidence: '"[VENDOR]" in Draft.docx ¶14',
      },
    ]);
  });

  it('sorts the other outcomes into overridden, passed, not applicable and info', () => {
    const out = toRovoOutput(r, context);
    expect(out.overridden).toEqual([
      { check: 'Finance approval', by: 'Dana Reviewer', note: 'CFO approved by phone' },
    ]);
    expect(out.passed).toEqual(['Contract value filled in']);
    expect(out.notApplicable).toEqual([{ check: 'Party name matches', reason: 'Privacy mode is on.' }]);
    expect(out.info).toEqual(['Send to senior counsel.']);
  });

  it('says it was not saved, when the last saved result was, and adds the disclaimer', () => {
    const out = toRovoOutput(r, context);
    expect(out).toMatchObject({
      issueKey: 'CLSD-8',
      overall: 'attention',
      flagCount: 2,
      requestType: 'Employment contract',
      privacyMode: false,
      persisted: false,
      lastSavedResultAt: '2026-12-15T10:02:11.000Z',
      disclaimer: ROVO_DISCLAIMER,
    });
    expect(ROVO_DISCLAIMER).toBe(
      'Scrutineer checks process steps only. It does not review legal content or give legal advice.',
    );
  });

  it('leaves out a routing hint that does not apply', () => {
    const none = result([
      outcome({ title: 'Routing', type: 'routingHint', info: true, outcome: 'na', reason: 'No suggestion.' }),
    ]);
    const out = toRovoOutput(none, context);
    expect(out.info).toEqual([]);
    expect(out.notApplicable).toEqual([]);
  });

  it('shows "someone" when an overrider’s name is unknown', () => {
    const out = toRovoOutput(r, { ...context, names: {} });
    expect(out.overridden[0]?.by).toBe('someone');
  });

  it('stays under 50 KB for a 20-check result', () => {
    const many = Array.from({ length: 20 }, (_, i) =>
      outcome({
        checkId: `c${i}`,
        title: 'T'.repeat(80),
        outcome: 'flag',
        reason: 'R'.repeat(300),
        owedBy: 'Requester',
        fixHint: 'F'.repeat(160),
        evidence: 'E'.repeat(200),
      }),
    );
    const size = new TextEncoder().encode(JSON.stringify(toRovoOutput(result(many), context))).length;
    expect(size).toBeLessThan(50 * 1024);
  });
});

describe('rovoError', () => {
  it.each([
    ['NOT_VISIBLE_OR_NOT_FOUND', /cannot find that request, or you do not have access/],
    ['NOT_A_REQUEST', /not a service request/],
    ['NOT_CONFIGURED', /not set up yet/],
  ] as const)('%s has a plain message and the disclaimer', (code, message) => {
    const error = rovoError(code);
    expect(error.error).toBe(code);
    expect(error.message).toMatch(message);
    expect(error.disclaimer).toBe(ROVO_DISCLAIMER);
  });

  it('NO_DEFINITION names the request type', () => {
    expect(rovoError('NO_DEFINITION', { requestType: 'Request a legal review' })).toMatchObject({
      error: 'NO_DEFINITION',
      requestType: 'Request a legal review',
      message: 'There is no definition of ready for "Request a legal review" yet. A Jira admin can add one in the Scrutineer settings.',
    });
  });

  it('never says whether a hidden ticket exists', () => {
    const { message } = rovoError('NOT_VISIBLE_OR_NOT_FOUND');
    expect(message).not.toMatch(/exists|permission to see this ticket/);
  });
});

describe('describeCheck', () => {
  const check = (c: Partial<CheckConfig> & Pick<CheckConfig, 'type' | 'params'>) =>
    ({ id: 'x', title: 'X', owedBy: 'Requester', fixHint: 'f', enabled: true, ...c }) as CheckConfig;

  it.each([
    [check({ type: 'requiredAttachment', params: { keywords: ['quote'] } }), 'Requires an attachment whose name contains "quote".'],
    [check({ type: 'requiredField', params: { fieldId: 'f', fieldName: 'Contract value' } }), 'Requires the Contract value field to be filled in.'],
    [
      check({ type: 'approvalRecorded', params: { source: 'jsm', condition: 'valueAbove', valueFieldId: 'v', threshold: 50000 } }),
      'Requires a recorded approval when the value is above 50,000.',
    ],
    [check({ type: 'approvalRecorded', params: { source: 'jsm', condition: 'always' } }), 'Requires a recorded approval.'],
    [check({ type: 'reviewerAssigned', params: {} }), 'Requires an assignee or a named reviewer.'],
    [check({ type: 'deadline', params: {} }), 'Requires a due date that has not passed.'],
    [check({ type: 'latestVersion', params: { finalKeyword: 'final' } }), 'Requires the newest file to be the only one marked "final".'],
    [check({ type: 'linkedPage', params: { minContentChars: 200 } }), 'Requires each linked Confluence page to have at least 200 characters of content.'],
    [check({ type: 'placeholderScan', params: {} }), 'Requires no leftover placeholder text, such as [NAME] or TBC, in the .docx drafts.'],
    [check({ type: 'partyNameMatch', params: { fieldId: 'f' } }), 'Requires the counterparty name to appear in the newest .docx draft.'],
    [check({ type: 'signatureBlock', params: { markers: ['Signed', 'Signature'] } }), 'Requires a signature block ("Signed" or "Signature") in the newest .docx draft.'],
    [check({ type: 'routingHint', params: { highRisk: true, suggestion: 'Send to senior counsel.' } }), 'Suggests routing: Send to senior counsel.'],
  ])('%#: %s', (config, plain) => {
    expect(describeCheck(config)).toBe(plain);
  });
});

describe('toDefinitionExplanation', () => {
  it('lists every rule in order with who owes it and a plain description', () => {
    const { checks } = resolvePresetFields(getPreset('vendor')!, fieldMap);
    const definition = makeDefinition(checks, { name: 'Vendor contract', version: 3 });
    const out = toDefinitionExplanation(definition, 'Request a contract review');
    expect(out.requestType).toBe('Request a contract review');
    expect(out.version).toBe(3);
    expect(out.rules[0]).toEqual({
      title: 'Quote attached',
      owedBy: 'Requester',
      enabled: true,
      plain: 'Requires an attachment whose name contains "quote".',
    });
    expect(out.rules.map((r) => r.title)).toEqual(checks.map((c) => c.title));
    expect(out.disclaimer).toBe(ROVO_DISCLAIMER);
  });
});
