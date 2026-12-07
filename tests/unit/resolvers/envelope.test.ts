import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../../../src/errors';
import {
  fail,
  ok,
  toFailure,
  UNEXPECTED_MESSAGE,
  withEnvelope,
} from '../../../src/resolvers/envelope';

describe('envelope helpers', () => {
  it('ok wraps data', () => {
    expect(ok({ a: 1 })).toEqual({ ok: true, data: { a: 1 } });
  });

  it('fail carries code and message, and details only when present', () => {
    expect(fail('NOT_CONFIGURED', 'Set up first')).toEqual({
      ok: false,
      error: { code: 'NOT_CONFIGURED', message: 'Set up first' },
    });
    expect(
      fail('VALIDATION', 'Bad', [{ checkId: 'a', field: 'title', message: 'Required' }]),
    ).toEqual({
      ok: false,
      error: {
        code: 'VALIDATION',
        message: 'Bad',
        details: [{ checkId: 'a', field: 'title', message: 'Required' }],
      },
    });
  });

  it('toFailure keeps AppError codes and hides unexpected errors', () => {
    expect(toFailure(new AppError('FORBIDDEN', 'No access'))).toEqual(
      fail('FORBIDDEN', 'No access'),
    );
    expect(toFailure(new Error('stack trace with internals'))).toEqual(
      fail('UPSTREAM', UNEXPECTED_MESSAGE),
    );
  });
});

describe('withEnvelope', () => {
  it('returns ok for sync and async handlers', async () => {
    expect(await withEnvelope(() => 1)({})).toEqual({ ok: true, data: 1 });
    expect(await withEnvelope(async () => 'x')({})).toEqual({ ok: true, data: 'x' });
  });

  it('never throws', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const handler = withEnvelope(() => {
      throw new AppError('NOT_FOUND', 'Gone');
    });
    expect(await handler({})).toEqual(fail('NOT_FOUND', 'Gone'));
    expect(await withEnvelope(() => Promise.reject(new Error('x')))({})).toEqual(
      fail('UPSTREAM', UNEXPECTED_MESSAGE),
    );
  });
});
