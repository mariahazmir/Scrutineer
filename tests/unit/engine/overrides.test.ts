/**
 * How overrides apply in the engine (data-model.md "How an override applies", T045).
 */
import { describe, expect, it } from 'vitest';
import { evaluate } from '../../../src/engine/evaluate';
import type { CheckRegistry, Override } from '../../../src/engine/types';
import { DEFAULT_PLACEHOLDER_PATTERNS } from '../../../src/engine/types';
import { fieldCheck, makeDefinition, makeInput, makeSnapshot } from './builders';
import { golden, presetDefinition } from './fixtures';

/** requiredField flags when the field is missing, passes when present, N/A when "na". */
const stub: CheckRegistry = {
  requiredField: (check, { snapshot }) => {
    const value = snapshot.fields[check.params.fieldId];
    if (value === 'na') return { outcome: 'na', reason: 'Not needed.' };
    return value === undefined
      ? { outcome: 'flag', reason: `${check.params.fieldName} is empty.` }
      : { outcome: 'pass', reason: `${check.params.fieldName} is filled in.` };
  },
};

function override(checkId: string, extra: Partial<Override> = {}): Override {
  return {
    issueId: '10001',
    checkId,
    active: true,
    by: 'agent-1',
    at: '2026-12-11T03:00:00.000Z',
    note: 'CFO approved by phone',
    log: [
      {
        action: 'set',
        by: 'agent-1',
        at: '2026-12-11T03:00:00.000Z',
        note: 'CFO approved by phone',
      },
    ],
    ...extra,
  };
}

const definition = makeDefinition([fieldCheck('a'), fieldCheck('b')]);

describe('overrides in evaluate', () => {
  it('turns a flag into overridden, keeps owedBy, drops the fix hint and is not counted', () => {
    const result = evaluate(makeInput({ definition, overrides: [override('a')] }), stub);
    const a = result.outcomes.find((o) => o.checkId === 'a');
    expect(a).toMatchObject({
      outcome: 'overridden',
      owedBy: 'Requester',
      fixHint: null,
      reason: 'a is empty.',
      override: { by: 'agent-1', at: '2026-12-11T03:00:00.000Z', note: 'CFO approved by phone' },
    });
    expect(result.flagCount).toBe(1);
    expect(result.overall).toBe('attention');
  });

  it('overriding every flag makes the result ready', () => {
    const result = evaluate(
      makeInput({ definition, overrides: [override('a'), override('b')] }),
      stub,
    );
    expect(result.overall).toBe('ready');
    expect(result.flagCount).toBe(0);
  });

  it('ignores an override when the check passes or is N/A', () => {
    const snapshot = makeSnapshot({ fields: { customfield_a: 'x', customfield_b: 'na' } });
    const result = evaluate(
      makeInput({ snapshot, definition, overrides: [override('a'), override('b')] }),
      stub,
    );
    expect(result.outcomes.map((o) => o.outcome)).toEqual(['pass', 'na']);
    expect(result.outcomes.every((o) => o.override === undefined)).toBe(true);
  });

  it('ignores overrides for checks no longer in the definition', () => {
    const result = evaluate(makeInput({ definition, overrides: [override('gone')] }), stub);
    expect(result.outcomes.map((o) => o.checkId)).toEqual(['a', 'b']);
    expect(result.flagCount).toBe(2);
  });

  it('a removed override counts as a flag again', () => {
    const removed = override('a', {
      active: false,
      removedBy: 'agent-2',
      removedAt: '2026-12-11T04:00:00.000Z',
    });
    const result = evaluate(makeInput({ definition, overrides: [removed] }), stub);
    expect(result.outcomes[0]).toMatchObject({ outcome: 'flag', fixHint: 'Fix a' });
    expect(result.outcomes[0]?.override).toBeUndefined();
    expect(result.flagCount).toBe(2);
  });

  it('ignores an override recorded for a different issue', () => {
    const result = evaluate(
      makeInput({ definition, overrides: [override('a', { issueId: '99999' })] }),
      stub,
    );
    expect(result.flagCount).toBe(2);
  });

  it('golden: LEGAL-12 with the finance approval overridden has one flag fewer', () => {
    const snapshot = golden.legal12();
    const def = presetDefinition('vendor', snapshot.requestTypeId ?? '');
    const settings = { privacyMode: false, placeholderPatterns: [...DEFAULT_PLACEHOLDER_PATTERNS] };
    const plain = evaluate({ snapshot, definition: def, settings, overrides: [] });
    const withOverride = evaluate({
      snapshot,
      definition: def,
      settings,
      overrides: [override('finance-approval', { issueId: snapshot.issueId })],
    });
    expect(withOverride.flagCount).toBe(plain.flagCount - 1);
    expect(withOverride.outcomes.find((o) => o.checkId === 'finance-approval')?.outcome).toBe(
      'overridden',
    );
    expect(withOverride.overall).toBe('attention');
  });
});
