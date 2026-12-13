import { describe, expect, it } from 'vitest';
import { evaluate } from '../../../src/engine/evaluate';
import type { CheckRegistry } from '../../../src/engine/types';
import { fieldCheck, makeDefinition, makeInput, makeSnapshot } from './builders';

/**
 * Stub registry: a requiredField check flags when its field is missing from the snapshot and
 * passes otherwise. The real check arrives in Phase 3 (T030); these tests cover only the
 * engine guarantees in contracts/engine.md (1–5).
 */
const stub: CheckRegistry = {
  requiredField: (config, { snapshot }) =>
    snapshot.fields[config.params.fieldId] === undefined
      ? { outcome: 'flag', reason: `${config.params.fieldName} is empty.` }
      : { outcome: 'pass', reason: `${config.params.fieldName} is filled in.` },
  routingHint: (config) => ({ outcome: 'pass', reason: config.params.suggestion, info: true }),
};

const threeChecks = makeDefinition([fieldCheck('a'), fieldCheck('b'), fieldCheck('c')]);

describe('evaluate: guarantee 1, deterministic', () => {
  it('gives identical output for identical input, compared field by field', () => {
    const input = makeInput({
      definition: threeChecks,
      snapshot: makeSnapshot({ fields: { customfield_b: 'x' } }),
    });
    const runs = Array.from({ length: 10 }, () => evaluate(input, stub));
    for (const run of runs) expect(run).toStrictEqual(runs[0]);
  });

  it('does not mutate its input', () => {
    const input = makeInput({ definition: threeChecks });
    const before = structuredClone(input);
    evaluate(input, stub);
    expect(input).toStrictEqual(before);
  });
});

describe('evaluate: guarantee 2, definition order, disabled checks left out', () => {
  it('returns outcomes in definition order', () => {
    const def = makeDefinition([fieldCheck('c'), fieldCheck('a'), fieldCheck('b')]);
    const result = evaluate(makeInput({ definition: def }), stub);
    expect(result.outcomes.map((o) => o.checkId)).toEqual(['c', 'a', 'b']);
  });

  it('leaves disabled checks out', () => {
    const def = makeDefinition([
      fieldCheck('a'),
      fieldCheck('b', { enabled: false }),
      fieldCheck('c'),
    ]);
    const result = evaluate(makeInput({ definition: def }), stub);
    expect(result.outcomes.map((o) => o.checkId)).toEqual(['a', 'c']);
    expect(result.flagCount).toBe(2);
  });
});

describe('evaluate: guarantee 3, reasons, owed-by and fix hints', () => {
  it('copies title, owedBy and fixHint onto flags', () => {
    const def = makeDefinition([fieldCheck('a', { owedBy: 'Approver', fixHint: 'Ask finance.' })]);
    const [outcome] = evaluate(makeInput({ definition: def }), stub).outcomes;
    expect(outcome).toMatchObject({
      checkId: 'a',
      type: 'requiredField',
      title: 'Check a',
      outcome: 'flag',
      reason: 'a is empty.',
      owedBy: 'Approver',
      fixHint: 'Ask finance.',
      info: false,
    });
  });

  it('leaves owedBy and fixHint null on passes', () => {
    const def = makeDefinition([fieldCheck('a')]);
    const snapshot = makeSnapshot({ fields: { customfield_a: 'filled' } });
    const [outcome] = evaluate(makeInput({ definition: def, snapshot }), stub).outcomes;
    expect(outcome).toMatchObject({ outcome: 'pass', owedBy: null, fixHint: null });
  });

  it('returns N/A with a reason for a check type this version cannot run yet', () => {
    const def = makeDefinition([
      {
        id: 'sig',
        type: 'signatureBlock',
        title: 'Signature block present',
        owedBy: 'Preparer',
        fixHint: 'Add a signature block.',
        enabled: true,
        params: { markers: ['signature'] },
      },
    ]);
    const [outcome] = evaluate(makeInput({ definition: def }), stub).outcomes;
    expect(outcome?.outcome).toBe('na');
    expect(outcome?.reason).not.toBe('');
  });

  it('never returns an empty reason, even if a check does', () => {
    const blank: CheckRegistry = { requiredField: () => ({ outcome: 'flag', reason: '  ' }) };
    const [outcome] = evaluate(
      makeInput({ definition: makeDefinition([fieldCheck('a')]) }),
      blank,
    ).outcomes;
    expect(outcome?.reason.trim()).not.toBe('');
  });

  it('turns a check that throws into a "Could not verify" flag instead of failing the run', () => {
    const throwing: CheckRegistry = {
      requiredField: () => {
        throw new Error('boom');
      },
    };
    const result = evaluate(
      makeInput({ definition: makeDefinition([fieldCheck('a'), fieldCheck('b')]) }),
      throwing,
    );
    expect(result.outcomes).toHaveLength(2);
    expect(result.outcomes[0]?.outcome).toBe('flag');
    expect(result.outcomes[0]?.reason).toMatch(/^Could not verify:/);
  });
});

describe('evaluate: guarantee 4, overall', () => {
  it('is not-a-request with no outcomes when the issue has no request type', () => {
    const result = evaluate(
      makeInput({ definition: threeChecks, snapshot: makeSnapshot({ requestTypeId: null }) }),
      stub,
    );
    expect(result.overall).toBe('not-a-request');
    expect(result.outcomes).toEqual([]);
    expect(result.flagCount).toBe(0);
  });

  it('is no-definition with no outcomes when there is no definition', () => {
    const result = evaluate(makeInput({ definition: null }), stub);
    expect(result.overall).toBe('no-definition');
    expect(result.outcomes).toEqual([]);
    expect(result.definitionVersion).toBeNull();
  });

  it('is attention when any outcome is a flag', () => {
    const snapshot = makeSnapshot({ fields: { customfield_a: 'x', customfield_b: 'x' } });
    expect(evaluate(makeInput({ definition: threeChecks, snapshot }), stub).overall).toBe(
      'attention',
    );
  });

  it('is ready when nothing is flagged', () => {
    const snapshot = makeSnapshot({
      fields: { customfield_a: 1, customfield_b: 2, customfield_c: 3 },
    });
    expect(evaluate(makeInput({ definition: threeChecks, snapshot }), stub).overall).toBe('ready');
  });

  it('is ready for a definition whose checks are all disabled', () => {
    const def = makeDefinition([fieldCheck('a', { enabled: false })]);
    const result = evaluate(makeInput({ definition: def }), stub);
    expect(result.overall).toBe('ready');
    expect(result.outcomes).toEqual([]);
  });
});

describe('evaluate: guarantee 5, flagCount', () => {
  it('counts only flag outcomes', () => {
    const snapshot = makeSnapshot({ fields: { customfield_b: 'x' } });
    expect(evaluate(makeInput({ definition: threeChecks, snapshot }), stub).flagCount).toBe(2);
  });

  it('never counts info outcomes', () => {
    const def = makeDefinition([
      fieldCheck('a'),
      {
        id: 'route',
        type: 'routingHint',
        title: 'Routing hint',
        fixHint: 'n/a',
        enabled: true,
        params: { highRisk: true, suggestion: 'Ask a senior reviewer.' },
      },
    ]);
    const result = evaluate(makeInput({ definition: def }), stub);
    expect(result.flagCount).toBe(1);
    expect(result.outcomes[1]).toMatchObject({ checkId: 'route', info: true, owedBy: null });
  });
});

describe('evaluate: result metadata', () => {
  it('copies ids, privacy mode, definition version and dataRead', () => {
    const snapshot = makeSnapshot({ issueId: '555', issueKey: 'CLSD-9', dataRead: ['fields'] });
    const result = evaluate(
      makeInput({
        snapshot,
        definition: threeChecks,
        settings: { privacyMode: true, placeholderPatterns: [] },
      }),
      stub,
    );
    expect(result).toMatchObject({
      issueId: '555',
      issueKey: 'CLSD-9',
      privacyMode: true,
      definitionVersion: 3,
      dataRead: ['fields'],
    });
  });
});

describe('evaluate: other requests named (FR-083)', () => {
  const naming: CheckRegistry = {
    requiredField: () => ({
      outcome: 'flag',
      reason: 'CLSD-7 says so.',
      evidence: 'CLSD-7',
      refs: [{ key: 'CLSD-7', detail: 'Globex' }],
      redacted: { reason: 'Another request in this project says so.' },
    }),
  };

  it('copies refs and the version without details onto the outcome', () => {
    const [outcome] = evaluate(makeInput({ definition: makeDefinition([fieldCheck('a')]) }), naming).outcomes;
    expect(outcome?.refs).toEqual([{ key: 'CLSD-7', detail: 'Globex' }]);
    expect(outcome?.redacted).toEqual({ reason: 'Another request in this project says so.' });
  });

  it('leaves both out when the check names nobody', () => {
    const [outcome] = evaluate(makeInput({ definition: makeDefinition([fieldCheck('a')]) }), stub).outcomes;
    expect(outcome).not.toHaveProperty('refs');
    expect(outcome).not.toHaveProperty('redacted');
  });

  it('supplies a generic version when a check names requests but gives none', () => {
    const careless: CheckRegistry = {
      requiredField: () => ({ outcome: 'flag', reason: 'CLSD-7 says so.', refs: [{ key: 'CLSD-7' }] }),
    };
    const [outcome] = evaluate(makeInput({ definition: makeDefinition([fieldCheck('a')]) }), careless).outcomes;
    expect(outcome?.redacted?.reason).toBe('This result refers to another request in this project.');
    expect(outcome?.redacted?.evidence).toBeUndefined();
  });
});
