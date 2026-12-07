import { describe, expect, it } from 'vitest';
import { requiredField } from '../../../src/engine/checks/requiredField';
import { config, ctx } from './checkHarness';

const counterparty = config('requiredField', {
  fieldId: 'customfield_10101',
  fieldName: 'Counterparty name',
});

describe('requiredField (C-2, FR-011)', () => {
  it.each([
    ['null', null],
    ['an empty string', ''],
    ['an empty list', []],
    ['missing from the issue', undefined],
  ])('flags when the field is %s', (_label, value) => {
    const fields = value === undefined ? {} : { customfield_10101: value };
    const result = requiredField(counterparty, ctx({ fields }));
    expect(result.outcome).toBe('flag');
    expect(result.reason).toBe('Counterparty name is empty.');
  });

  it.each([
    ['text', 'Acme Ltd'],
    ['a number', 120000],
    ['zero', 0],
    ['a select option', { value: 'High' }],
    ['a list with values', [{ value: 'A' }]],
  ])('passes when the field holds %s', (_label, value) => {
    const result = requiredField(counterparty, ctx({ fields: { customfield_10101: value } }));
    expect(result.outcome).toBe('pass');
    expect(result.reason).toBe('Counterparty name is filled in.');
  });
});
