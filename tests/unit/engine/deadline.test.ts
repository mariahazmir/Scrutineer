import { describe, expect, it } from 'vitest';
import { deadline } from '../../../src/engine/checks/deadline';
import { config, ctx } from './checkHarness';

const dueDate = config('deadline', {});
const TODAY = '2026-12-10';

describe('deadline (C-5, FR-014)', () => {
  it('passes when due today (spec edge case)', () => {
    const result = deadline(dueDate, ctx({ today: TODAY, fields: { duedate: TODAY } }));
    expect(result.outcome).toBe('pass');
    expect(result.reason).toBe('Due 2026-12-10, which is today.');
  });

  it('passes when due later, saying how many days are left', () => {
    const result = deadline(dueDate, ctx({ today: TODAY, fields: { duedate: '2026-12-17' } }));
    expect(result.outcome).toBe('pass');
    expect(result.reason).toBe('Due 2026-12-17, in 7 days.');
  });

  it('uses the singular for one day', () => {
    const result = deadline(dueDate, ctx({ today: TODAY, fields: { duedate: '2026-12-11' } }));
    expect(result.reason).toBe('Due 2026-12-11, in 1 day.');
  });

  it('flags when due yesterday', () => {
    const result = deadline(dueDate, ctx({ today: TODAY, fields: { duedate: '2026-12-09' } }));
    expect(result.outcome).toBe('flag');
    expect(result.reason).toBe('The due date 2026-12-09 has passed (1 day ago).');
  });

  it('counts days across month and year ends', () => {
    const result = deadline(
      dueDate,
      ctx({ today: '2027-01-02', fields: { duedate: '2026-12-30' } }),
    );
    expect(result.reason).toBe('The due date 2026-12-30 has passed (3 days ago).');
  });

  it('flags when there is no due date', () => {
    for (const fields of [{}, { duedate: null }, { duedate: '' }]) {
      const result = deadline(dueDate, ctx({ today: TODAY, fields }));
      expect(result.outcome).toBe('flag');
      expect(result.reason).toBe('No due date is set.');
    }
  });

  it('reads a custom due date field, including date-time values', () => {
    const check = config('deadline', { dueFieldId: 'customfield_10300' });
    const result = deadline(
      check,
      ctx({ today: TODAY, fields: { customfield_10300: '2026-12-12T17:00:00.000+0800' } }),
    );
    expect(result.outcome).toBe('pass');
    expect(result.reason).toBe('Due 2026-12-12, in 2 days.');
  });

  it('ignores the default due date when a custom field is set', () => {
    const check = config('deadline', { dueFieldId: 'customfield_10300' });
    const result = deadline(check, ctx({ today: TODAY, fields: { duedate: '2026-12-31' } }));
    expect(result.outcome).toBe('flag');
  });

  it('cannot verify a value that is not a date', () => {
    const result = deadline(dueDate, ctx({ today: TODAY, fields: { duedate: 'next week' } }));
    expect(result.outcome).toBe('flag');
    expect(result.reason).toMatch(/^Could not verify:/);
  });
});
