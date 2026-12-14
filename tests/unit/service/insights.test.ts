/** T091: 30-day insight counters by request type and check, never by person (FR-070, FR-071). */
import { describe, expect, it, vi } from 'vitest';

vi.mock('@forge/kvs', () => ({ kvs: {} }));
vi.mock('@forge/api', () => ({ default: {}, route: () => '' }));

import { createStore } from '../../../src/adapters/store';
import type { CheckOutcome, DefinitionOfReady } from '../../../src/engine/types';
import { getInsights, type AdminPorts } from '../../../src/service/admin';
import {
  addRun,
  type InsightBucket,
  INSIGHT_SLOTS,
  recordRun,
  slotFor,
  sumBuckets,
  windowFor,
} from '../../../src/service/insights';
import { runCheck } from '../../../src/service/runCheck';
import { fakePorts, memoryKv, SETTINGS } from './fakePorts';

const outcome = (checkId: string, o: CheckOutcome['outcome'], extra: Partial<CheckOutcome> = {}): CheckOutcome => ({
  checkId,
  type: 'requiredField',
  title: checkId,
  outcome: o,
  reason: 'r',
  owedBy: null,
  fixHint: null,
  info: false,
  ...extra,
});

const attention = {
  overall: 'attention' as const,
  outcomes: [
    outcome('quote', 'flag'),
    outcome('value', 'pass'),
    outcome('finance', 'overridden'),
    outcome('route', 'pass', { type: 'routingHint', info: true }),
  ],
};
const ready = { overall: 'ready' as const, outcomes: [outcome('quote', 'pass'), outcome('value', 'pass')] };

describe('addRun', () => {
  it('counts runs, flagged runs and flags per check, overrides included, hints left out', () => {
    const b = addRun(addRun(undefined, '2026-12-08', '25', attention), '2026-12-08', '25', ready);
    expect(b.types).toEqual({ '25': { runs: 2, flagged: 1 } });
    expect(b.checks['25/quote']).toMatchObject({ runs: 2, flags: 1 });
    expect(b.checks['25/finance']).toMatchObject({ runs: 1, flags: 1 });
    expect(b.checks['25/route']).toBeUndefined();
  });

  it('starts the bucket again when its slot is reused for a newer day', () => {
    const old = addRun(undefined, '2026-11-07', '25', attention);
    expect(slotFor('2026-11-07')).toBe(slotFor('2026-12-08'));
    const fresh = addRun(old, '2026-12-08', '25', ready);
    expect(fresh.types['25']).toEqual({ runs: 1, flagged: 0 });
  });

  it('counts first checks and those that were Ready at the first check', () => {
    let b = addRun(undefined, '2026-12-09', '25', ready, true);
    b = addRun(b, '2026-12-09', '25', attention, true);
    b = addRun(b, '2026-12-09', '25', ready); // a re-check: not a first check
    expect(b.types['25']).toEqual({ runs: 3, flagged: 1, firstChecks: 2, readyFirstTime: 1 });
  });

  it('reads buckets saved before first checks were counted as zero', () => {
    const old: InsightBucket = { day: '2026-12-08', types: { '25': { runs: 4, flagged: 3 } }, checks: {} };
    const fresh = addRun(undefined, '2026-12-09', '25', ready, true);
    expect(sumBuckets([old, fresh], '2026-12-09').types['25']).toEqual({
      runs: 5,
      flagged: 3,
      firstChecks: 1,
      readyFirstTime: 1,
    });
  });

  it('keeps check IDs apart per request type', () => {
    const b = addRun(addRun(undefined, '2026-12-08', '25', ready), '2026-12-08', '26', ready);
    expect(Object.keys(b.checks).sort()).toEqual(['25/quote', '25/value', '26/quote', '26/value']);
  });
});

describe('sumBuckets', () => {
  it('sums only the 30 days ending today', () => {
    const buckets = ['2026-11-08', '2026-11-09', '2026-12-08'].map((d) => addRun(undefined, d, '25', attention));
    const totals = sumBuckets(buckets, '2026-12-08');
    expect(totals.types['25']).toEqual({ runs: 2, flagged: 2, firstChecks: 0, readyFirstTime: 0 }); // 11-08 is 31 days back
    expect(windowFor('2026-12-08')).toEqual({ from: '2026-11-09', to: '2026-12-08' });
  });
});

describe('recording runs', () => {
  const definition: DefinitionOfReady = {
    requestTypeId: '25',
    name: 'Vendor',
    version: 1,
    checks: [
      {
        id: 'counterparty',
        type: 'requiredField',
        title: 'Counterparty filled in',
        owedBy: 'Requester',
        fixHint: 'Fill it in.',
        enabled: true,
        params: { fieldId: 'customfield_1', fieldName: 'Counterparty' },
      },
    ],
    updatedAt: '2026-12-08T09:00:00+08:00',
    updatedBy: 'admin',
  };

  it('counts saved runs, not unsaved ones, and stores nothing about people or tickets', async () => {
    const { ports, kv } = await fakePorts({ definition });
    await runCheck({ issueId: '10012', trigger: 'manual', runBy: 'acc-pat', as: 'user', persist: true }, ports);
    await runCheck({ issueId: '10012', trigger: 'agent', runBy: 'acc-pat', as: 'user', persist: false }, ports);
    const buckets = [...kv.data.entries()].filter(([k]) => k.startsWith('insights:'));
    expect(buckets).toHaveLength(1);
    const [, bucket] = buckets[0]!;
    expect(bucket).toMatchObject({ types: { '25': { runs: 1, flagged: 1 } } });
    const json = JSON.stringify(bucket);
    expect(json).not.toMatch(/acc-pat|10012|CLSD-12|manual|agent/);
  });

  it('counts only the first saved check of a request as a first check', async () => {
    const { ports, kv } = await fakePorts({ definition, issue: { fields: { customfield_1: 'Acme' } } });
    await runCheck({ issueId: '10012', trigger: 'manual', as: 'user', persist: true }, ports);
    await runCheck({ issueId: '10012', trigger: 'manual', as: 'user', persist: true }, ports);
    const [, bucket] = [...kv.data.entries()].find(([k]) => k.startsWith('insights:'))!;
    expect((bucket as InsightBucket).types['25']).toEqual({ runs: 2, flagged: 0, firstChecks: 1, readyFirstTime: 1 });
  });

  it('never breaks a check when the store fails', async () => {
    const store = createStore(memoryKv());
    store.getInsightBucket = vi.fn(async () => {
      throw new Error('kvs down');
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await expect(recordRun(store, '2026-12-08', '25', { ...ready, issueId: '1' } as never)).resolves.toBeUndefined();
    warn.mockRestore();
  });

  it('skips runs with no request type or no definition', async () => {
    const kv = memoryKv();
    const store = createStore(kv);
    await recordRun(store, '2026-12-08', null, { overall: 'ready', outcomes: [] } as never);
    await recordRun(store, '2026-12-08', '25', { overall: 'no-definition', outcomes: [] } as never);
    expect(kv.data.size).toBe(0);
  });
});

describe('getInsights', () => {
  async function ports(isAdmin = true) {
    const store = createStore(memoryKv());
    await store.saveSettings(SETTINGS);
    await store.saveDefinition({ ...(await import('../engine/builders')).makeDefinition([]), requestTypeId: '99', name: 'Old type' });
    const today = '2026-12-13'; // NOW below, in Asia/Shanghai
    let b = addRun(undefined, today, '25', attention);
    b = addRun(b, today, '25', ready);
    b = addRun(b, today, '99', attention);
    await store.putInsightBucket(slotFor(today), b);
    const p: AdminPorts = {
      store,
      hasGlobalPermission: vi.fn(async () => isAdmin),
      listServiceDesks: vi.fn(async () => []),
      listProjectStatuses: vi.fn(async () => []),
      listRequestTypes: vi.fn(async () => [{ id: '25', name: 'Request a contract review' }]),
      listFields: vi.fn(async () => []),
      now: () => new Date('2026-12-13T02:00:00.000Z'),
    };
    return p;
  }

  it('returns counts by request type and by check, most first, with names', async () => {
    const out = await getInsights(await ports());
    expect(out).toMatchObject({ days: 30, from: '2026-11-14', to: '2026-12-13' });
    expect(out.byRequestType).toEqual([
      { id: '25', name: 'Request a contract review', runs: 2, flagged: 1, firstChecks: 0, readyFirstTime: 0, caughtFirstTime: 0 },
      { id: '99', name: 'Old type', runs: 1, flagged: 1, firstChecks: 0, readyFirstTime: 0, caughtFirstTime: 0 },
    ]);
    expect(out.caughtAtFirstCheck).toEqual({ caught: 0, firstChecks: 0 });
    expect(out.byCheck[0]).toEqual({
      requestTypeId: '99',
      requestTypeName: 'Old type',
      checkId: 'finance',
      title: 'finance',
      runs: 1,
      flags: 1,
    });
    expect(out.byCheck.every((c) => !('runBy' in c) && !('accountId' in c))).toBe(true);
  });

  it('gives "caught incomplete at first check" by request type and as a headline (FR-090)', async () => {
    const p = await ports();
    const today = '2026-12-13';
    let b = await p.store.getInsightBucket(slotFor(today));
    b = addRun(b, today, '25', attention, true);
    b = addRun(b, today, '25', attention, true);
    b = addRun(b, today, '25', ready, true);
    b = addRun(b, today, '99', ready, true);
    await p.store.putInsightBucket(slotFor(today), b);
    const out = await getInsights(p);
    expect(out.byRequestType.find((t) => t.id === '25')).toMatchObject({ firstChecks: 3, readyFirstTime: 1, caughtFirstTime: 2 });
    expect(out.byRequestType.find((t) => t.id === '99')).toMatchObject({ firstChecks: 1, readyFirstTime: 1, caughtFirstTime: 0 });
    expect(out.caughtAtFirstCheck).toEqual({ caught: 2, firstChecks: 4 });
  });

  it('is for Jira administrators only', async () => {
    await expect(getInsights(await ports(false))).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('reads every slot once', async () => {
    const p = await ports();
    const spy = vi.spyOn(p.store, 'getInsightBucket');
    await getInsights(p);
    expect(spy).toHaveBeenCalledTimes(INSIGHT_SLOTS);
  });
});
