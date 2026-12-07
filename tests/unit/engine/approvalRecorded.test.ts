import { describe, expect, it } from 'vitest';
import { approvalRecorded } from '../../../src/engine/checks/approvalRecorded';
import type { CheckParamsByType } from '../../../src/engine/types';
import { config, ctx } from './checkHarness';

type Params = CheckParamsByType['approvalRecorded'];

const VALUE = 'customfield_10100';

const jsmAbove = (extra: Partial<Params> = {}) =>
  config('approvalRecorded', {
    source: 'jsm',
    nameKeyword: 'finance',
    condition: 'valueAbove',
    valueFieldId: VALUE,
    threshold: 50000,
    ...extra,
  });

const approved = { name: 'Finance approval', finalDecision: 'approved' };

describe('approvalRecorded (C-3, FR-012): when approval is needed', () => {
  it('is N/A when the value is at or below the threshold', () => {
    const result = approvalRecorded(jsmAbove(), ctx({ fields: { [VALUE]: 50000 } }));
    expect(result.outcome).toBe('na');
    expect(result.reason).toBe('Not needed: the value 50,000 is not above 50,000.');
  });

  it('needs approval when the value is above the threshold', () => {
    const result = approvalRecorded(
      jsmAbove(),
      ctx({ fields: { [VALUE]: 120000 }, approvals: [] }),
    );
    expect(result.outcome).toBe('flag');
    expect(result.reason).toBe(
      'The value 120,000 is above 50,000, and no approval matching "finance" is recorded.',
    );
  });

  it('reads numeric strings', () => {
    const result = approvalRecorded(jsmAbove(), ctx({ fields: { [VALUE]: '120,000' } }));
    expect(result.outcome).toBe('flag');
  });

  it('flags when the value is missing (spec edge case)', () => {
    const result = approvalRecorded(jsmAbove(), ctx({ fields: { [VALUE]: null } }));
    expect(result.outcome).toBe('flag');
    expect(result.reason).toBe(
      'The contract value is missing, so Scrutineer cannot tell whether approval is needed.',
    );
  });

  it('cannot verify a value that is not a number', () => {
    const result = approvalRecorded(jsmAbove(), ctx({ fields: { [VALUE]: 'lots' } }));
    expect(result.outcome).toBe('flag');
    expect(result.reason).toMatch(/^Could not verify:/);
  });

  it('always needs approval when condition is "always"', () => {
    const check = config('approvalRecorded', { source: 'jsm', condition: 'always' });
    const result = approvalRecorded(check, ctx({ approvals: [] }));
    expect(result.outcome).toBe('flag');
    expect(result.reason).toBe('No approval is recorded.');
  });

  it('cannot verify a valueAbove check with no threshold', () => {
    const check = jsmAbove({ threshold: undefined });
    const result = approvalRecorded(check, ctx({ fields: { [VALUE]: 1 } }));
    expect(result.reason).toMatch(/^Could not verify:/);
  });
});

describe('approvalRecorded: source jsm', () => {
  it('passes when a matching approval is approved', () => {
    const result = approvalRecorded(
      jsmAbove(),
      ctx({ fields: { [VALUE]: 120000 }, approvals: [approved] }),
    );
    expect(result.outcome).toBe('pass');
    expect(result.reason).toBe('Approved: "Finance approval".');
  });

  it('matches the name keyword case-insensitively', () => {
    const result = approvalRecorded(
      jsmAbove({ nameKeyword: 'FINANCE' }),
      ctx({ fields: { [VALUE]: 120000 }, approvals: [approved] }),
    );
    expect(result.outcome).toBe('pass');
  });

  it('ignores approvals with other names or decisions', () => {
    const result = approvalRecorded(
      jsmAbove(),
      ctx({
        fields: { [VALUE]: 120000 },
        approvals: [
          { name: 'Manager approval', finalDecision: 'approved' },
          { name: 'Finance approval', finalDecision: 'declined' },
        ],
      }),
    );
    expect(result.outcome).toBe('flag');
  });

  it('says when a matching approval is still pending', () => {
    const result = approvalRecorded(
      jsmAbove(),
      ctx({
        fields: { [VALUE]: 120000 },
        approvals: [{ name: 'Finance approval', finalDecision: 'pending' }],
      }),
    );
    expect(result.outcome).toBe('flag');
    expect(result.reason).toContain('still waiting for a decision');
  });

  it('accepts any approved approval when there is no name keyword', () => {
    const check = config('approvalRecorded', { source: 'jsm', condition: 'always' });
    const result = approvalRecorded(
      check,
      ctx({ approvals: [{ name: 'Anything', finalDecision: 'approved' }] }),
    );
    expect(result.outcome).toBe('pass');
  });

  it('cannot verify when approvals could not be read (approvals: null)', () => {
    const result = approvalRecorded(
      jsmAbove(),
      ctx({ fields: { [VALUE]: 120000 }, approvals: null }),
    );
    expect(result.outcome).toBe('flag');
    expect(result.reason).toMatch(/^Could not verify:/);
  });
});

describe('approvalRecorded: source field (research R4 fallback)', () => {
  const FIELD = 'customfield_10200';
  const fieldCheck = (extra: Partial<Params> = {}) =>
    config('approvalRecorded', {
      source: 'field',
      fieldId: FIELD,
      condition: 'valueAbove',
      valueFieldId: VALUE,
      threshold: 50000,
      ...extra,
    });

  it('passes when the field says Approved, ignoring case', () => {
    const result = approvalRecorded(
      fieldCheck(),
      ctx({ fields: { [VALUE]: 120000, [FIELD]: { value: 'APPROVED' } }, approvals: null }),
    );
    expect(result.outcome).toBe('pass');
  });

  it('accepts a checkbox list that includes an approved value', () => {
    const result = approvalRecorded(
      fieldCheck({ approvedValues: ['Signed off'] }),
      ctx({ fields: { [VALUE]: 120000, [FIELD]: [{ value: 'Signed off' }] } }),
    );
    expect(result.outcome).toBe('pass');
  });

  it('flags when the field is empty or not approved', () => {
    for (const value of [null, { value: 'Pending' }, []]) {
      const result = approvalRecorded(
        fieldCheck(),
        ctx({ fields: { [VALUE]: 120000, [FIELD]: value } }),
      );
      expect(result.outcome).toBe('flag');
    }
  });

  it('cannot verify a field source with no field set', () => {
    const result = approvalRecorded(
      fieldCheck({ fieldId: undefined }),
      ctx({ fields: { [VALUE]: 120000 } }),
    );
    expect(result.reason).toMatch(/^Could not verify:/);
  });
});
