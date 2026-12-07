import { describe, expect, it } from 'vitest';
import { reviewerAssigned } from '../../../src/engine/checks/reviewerAssigned';
import { config, ctx } from './checkHarness';

const REVIEWER = 'customfield_10102';
const withField = config('reviewerAssigned', { reviewerFieldId: REVIEWER });
const assigneeOnly = config('reviewerAssigned', {});

describe('reviewerAssigned (C-4, FR-013)', () => {
  it('passes with an assignee only', () => {
    const result = reviewerAssigned(withField, ctx({ assigneeAccountId: 'acc-1' }));
    expect(result.outcome).toBe('pass');
    expect(result.reason).toBe('The request is assigned.');
  });

  it('passes with the reviewer field only', () => {
    const result = reviewerAssigned(
      withField,
      ctx({ fields: { [REVIEWER]: { accountId: 'acc-2', displayName: 'Dana Reviewer' } } }),
    );
    expect(result.outcome).toBe('pass');
    expect(result.reason).toBe('Legal reviewer is set: Dana Reviewer.');
  });

  it('flags when neither is set', () => {
    const result = reviewerAssigned(withField, ctx({ fields: { [REVIEWER]: null } }));
    expect(result.outcome).toBe('flag');
    expect(result.reason).toBe('Nobody is assigned and the legal reviewer field is empty.');
  });

  it('flags with a shorter reason when no reviewer field is configured', () => {
    const result = reviewerAssigned(assigneeOnly, ctx());
    expect(result.outcome).toBe('flag');
    expect(result.reason).toBe('Nobody is assigned.');
  });
});
