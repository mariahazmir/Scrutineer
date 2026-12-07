import { describe, expect, it } from 'vitest';
import { fieldNumber, fieldText, isEmptyValue, normaliseName } from '../../../src/engine/normalise';

describe('normaliseName', () => {
  it('lower-cases', () => {
    expect(normaliseName('ACME Ltd')).toBe('acme ltd');
  });

  it('strips . , ; : \' " ( )', () => {
    expect(normaliseName(`Acme, Ltd. (UK); "Holdings": O'Neil`)).toBe('acme ltd uk holdings oneil');
  });

  it('collapses whitespace, including tabs and newlines, and trims', () => {
    expect(normaliseName('  Acme \t\n  Limited  ')).toBe('acme limited');
  });

  it('collapses the whitespace left behind by stripped punctuation', () => {
    expect(normaliseName('Acme , Ltd')).toBe('acme ltd');
  });

  it('keeps other characters such as & and -', () => {
    expect(normaliseName('Smith & Jones-Brown')).toBe('smith & jones-brown');
  });

  it('returns an empty string for punctuation only', () => {
    expect(normaliseName(' .,;: ')).toBe('');
  });
});

describe('isEmptyValue', () => {
  it.each([
    ['null', null],
    ['undefined', undefined],
    ['empty string', ''],
    ['whitespace-only string', '   '],
    ['empty array', []],
  ])('treats %s as empty', (_label, value) => {
    expect(isEmptyValue(value)).toBe(true);
  });

  it.each([
    ['text', 'Acme'],
    ['zero', 0],
    ['false', false],
    ['non-empty array', ['a']],
    ['select option object', { value: 'High' }],
  ])('treats %s as filled', (_label, value) => {
    expect(isEmptyValue(value)).toBe(false);
  });
});

describe('fieldText', () => {
  it('returns strings as they are', () => {
    expect(fieldText('Acme Ltd')).toBe('Acme Ltd');
  });

  it('turns numbers into text', () => {
    expect(fieldText(120000)).toBe('120000');
  });

  it('reads value, name or displayName from Jira option and user objects', () => {
    expect(fieldText({ value: 'Approved' })).toBe('Approved');
    expect(fieldText({ name: 'Finance' })).toBe('Finance');
    expect(fieldText({ displayName: 'Dana Reviewer' })).toBe('Dana Reviewer');
  });

  it('joins arrays with ", "', () => {
    expect(fieldText([{ value: 'A' }, 'B'])).toBe('A, B');
  });

  it('returns an empty string for empty or unknown values', () => {
    expect(fieldText(null)).toBe('');
    expect(fieldText(undefined)).toBe('');
    expect(fieldText({ id: '1' })).toBe('');
  });
});

describe('fieldNumber', () => {
  it('reads numbers and numeric strings, and returns null otherwise', () => {
    expect(fieldNumber(120000)).toBe(120000);
    expect(fieldNumber('120,000.50')).toBe(120000.5);
    expect(fieldNumber('')).toBeNull();
    expect(fieldNumber('abc')).toBeNull();
    expect(fieldNumber(null)).toBeNull();
    expect(fieldNumber(Number.NaN)).toBeNull();
  });
});
