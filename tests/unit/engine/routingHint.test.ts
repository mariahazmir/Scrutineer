/** T089: routingHint (FR-020): information only, never a flag, never counted, nothing reassigned. */
import { describe, expect, it } from 'vitest';
import { routingHint } from '../../../src/engine/checks/routingHint';
import { evaluate } from '../../../src/engine/evaluate';
import type { CheckParamsByType } from '../../../src/engine/types';
import { makeDefinition, makeSnapshot } from './builders';
import { config, ctx } from './checkHarness';

const SUGGESTION = 'Send to senior counsel.';
const hint = (params: Partial<CheckParamsByType['routingHint']>) =>
  config('routingHint', { highRisk: false, suggestion: SUGGESTION, ...params });

describe('routingHint (FR-020)', () => {
  it('suggests for a request type marked high risk', () => {
    expect(routingHint(hint({ highRisk: true }), ctx())).toEqual({
      outcome: 'pass',
      info: true,
      reason: 'Send to senior counsel. This request type is marked high risk.',
    });
  });

  it('suggests when the value is above the threshold', () => {
    const result = routingHint(
      hint({ valueFieldId: 'cf_value', threshold: 100000 }),
      ctx({ fields: { cf_value: '250,000' } }),
    );
    expect(result).toEqual({
      outcome: 'pass',
      info: true,
      reason: 'Send to senior counsel. The value 250,000 is above 100,000.',
    });
  });

  it.each([
    [{ cf_value: 100000 }, 'No suggestion: the value 100,000 is not above 100,000.'],
    [{ cf_value: '' }, 'No suggestion: the value is missing or not a number.'],
    [{ cf_value: 'lots' }, 'No suggestion: the value is missing or not a number.'],
  ])('is N/A, never a flag, otherwise (%o)', (fields, reason) => {
    const result = routingHint(hint({ valueFieldId: 'cf_value', threshold: 100000 }), ctx({ fields }));
    expect(result).toEqual({ outcome: 'na', info: true, reason });
  });

  it('is N/A when nothing marks it high risk', () => {
    expect(routingHint(hint({}), ctx()).outcome).toBe('na');
  });

  it('is never counted: a ready request stays ready with a suggestion', () => {
    const definition = makeDefinition([{ ...hint({ highRisk: true }), id: 'route' }]);
    const out = evaluate({
      snapshot: makeSnapshot(),
      definition,
      settings: { privacyMode: false, placeholderPatterns: [] },
      overrides: [],
    });
    expect(out.overall).toBe('ready');
    expect(out.flagCount).toBe(0);
    expect(out.outcomes[0]).toMatchObject({ outcome: 'pass', info: true, owedBy: null, fixHint: null });
  });
});
