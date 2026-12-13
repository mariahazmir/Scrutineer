import { describe, expect, it } from 'vitest';
import type { CheckOutcome, ReadinessResult } from '../../../src/engine/types';
import { formatInternalComment, PROCESS_ONLY_LINE } from '../../../src/service/format';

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

const result = (outcomes: CheckOutcome[], flagCount: number): ReadinessResult => ({
  issueId: '66400',
  issueKey: 'CLSD-6',
  overall: flagCount > 0 ? 'attention' : 'ready',
  flagCount,
  outcomes,
  runAt: '2026-12-14T02:00:00.000Z',
  trigger: 'auto',
  privacyMode: false,
  definitionVersion: 3,
  dataRead: ['fields', 'attachmentMeta'],
  engineVersion: '0.0.0',
});

describe('formatInternalComment', () => {
  it('matches the contract shape: header, one bullet per flag with owed-by, process-only line', () => {
    const text = formatInternalComment(
      result(
        [
          outcome({
            title: 'Quote attached',
            outcome: 'flag',
            reason: 'No attachment has "quote" in its filename.',
            owedBy: 'Requester',
          }),
          outcome({ title: 'Contract value filled in' }),
          outcome({
            title: 'Finance approval recorded',
            outcome: 'flag',
            reason: 'The value 120,000 is above 50,000, and no approval is recorded.',
            owedBy: 'Approver',
          }),
        ],
        2,
      ),
    );
    expect(text).toBe(
      [
        'Scrutineer: Needs attention (2)',
        '• Quote attached: No attachment has "quote" in its filename (owed by Requester)',
        '• Finance approval recorded: The value 120,000 is above 50,000, and no approval is recorded (owed by Approver)',
        'Scrutineer checks process steps only. It does not review legal content or give legal advice.',
      ].join('\n'),
    );
  });

  it('leaves out passes, N/A, overridden and information-only outcomes', () => {
    const text = formatInternalComment(
      result(
        [
          outcome({ title: 'A', outcome: 'flag', reason: 'Missing.', owedBy: 'Preparer' }),
          outcome({ title: 'B', outcome: 'na' }),
          outcome({ title: 'C', outcome: 'overridden', owedBy: 'Approver' }),
          outcome({ title: 'D', outcome: 'flag', info: true }),
        ],
        1,
      ),
    );
    expect(text.split('\n')).toEqual([
      'Scrutineer: Needs attention (1)',
      '• A: Missing (owed by Preparer)',
      PROCESS_ONLY_LINE,
    ]);
  });

  it('always ends with the process-only line', () => {
    expect(formatInternalComment(result([], 0)).endsWith(PROCESS_ONLY_LINE)).toBe(true);
  });
});
