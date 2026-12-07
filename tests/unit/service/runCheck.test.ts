import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@forge/kvs', () => ({ kvs: {} }));
vi.mock('@forge/api', () => ({ default: {}, route: () => '' }));

import type { CheckConfig, DefinitionOfReady, ReadinessResult } from '../../../src/engine/types';
import {
  jqlDateTime,
  persistResult,
  READINESS_PROPERTY,
  runCheck,
} from '../../../src/service/runCheck';
import { referencedFields, needsJsmApprovals } from '../../../src/service/snapshot';
import { todayIn } from '../../../src/service/time';
import { ENGINE_VERSION } from '../../../src/version';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fakePorts } from './fakePorts';

const counterparty: CheckConfig = {
  id: 'counterparty',
  type: 'requiredField',
  title: 'Counterparty filled in',
  owedBy: 'Requester',
  fixHint: 'Fill it in.',
  enabled: true,
  params: { fieldId: 'customfield_10101', fieldName: 'Counterparty' },
};

const finance: CheckConfig = {
  id: 'finance-approval',
  type: 'approvalRecorded',
  title: 'Finance approval',
  owedBy: 'Approver',
  fixHint: 'Ask finance.',
  enabled: true,
  params: { source: 'jsm', condition: 'always', nameKeyword: 'finance' },
};

const definition: DefinitionOfReady = {
  requestTypeId: '25',
  name: 'Vendor',
  version: 4,
  checks: [counterparty, finance],
  updatedAt: '2026-12-08T09:00:00+08:00',
  updatedBy: 'admin',
};

function result(runAt: string, overrides: Partial<ReadinessResult> = {}): ReadinessResult {
  return {
    issueId: '10012',
    issueKey: 'CLSD-12',
    overall: 'attention',
    flagCount: 1,
    outcomes: [],
    runAt,
    trigger: 'manual',
    privacyMode: false,
    definitionVersion: 4,
    dataRead: ['fields'],
    engineVersion: ENGINE_VERSION,
    ...overrides,
  };
}

/** n distinct ISO times, one minute apart, oldest first. */
const minutes = (n: number) =>
  Array.from({ length: n }, (_, i) => new Date(Date.UTC(2026, 11, 10, 2, i)).toISOString());

beforeEach(() => vi.clearAllMocks());

describe('runCheck', () => {
  it('refuses to run before Scrutineer is configured', async () => {
    const { ports } = await fakePorts({ settings: null });
    await expect(
      runCheck({ issueId: '10012', trigger: 'manual', as: 'user', persist: true }, ports),
    ).rejects.toMatchObject({ code: 'NOT_CONFIGURED' });
  });

  it('evaluates the issue against its definition and stamps the run', async () => {
    const { ports } = await fakePorts({
      definition,
      issue: { fields: { customfield_10101: 'Acme Ltd', unrelated: 'x' } },
      approvals: [],
      times: ['2026-12-10T02:00:00.000Z'],
    });
    const { result: r, saved } = await runCheck(
      { issueId: '10012', trigger: 'manual', runBy: 'acc-sam', as: 'user', persist: true },
      ports,
    );
    expect(saved).toBe(true);
    expect(r).toMatchObject({
      issueId: '10012',
      issueKey: 'CLSD-12',
      overall: 'attention',
      flagCount: 1,
      runAt: '2026-12-10T02:00:00.000Z',
      trigger: 'manual',
      runBy: 'acc-sam',
      definitionVersion: 4,
      engineVersion: ENGINE_VERSION,
      dataRead: ['fields', 'attachmentMeta', 'approvals'],
    });
    expect(r.outcomes.map((o) => [o.checkId, o.outcome])).toEqual([
      ['counterparty', 'pass'],
      ['finance-approval', 'flag'],
    ]);
  });

  it('asks Jira only for the fields the definition references, as the given caller', async () => {
    const { ports } = await fakePorts({ definition });
    await runCheck({ issueId: '10012', trigger: 'auto', as: 'app', persist: false }, ports);
    expect(ports.getIssue).toHaveBeenCalledWith('10012', ['customfield_10101'], 'app');
    expect(ports.getRequest).toHaveBeenCalledWith('10012', 'app');
    expect(ports.getApprovals).toHaveBeenCalledWith('10012', 'app');
  });

  it('skips approvals when no check reads them from JSM', async () => {
    const { ports } = await fakePorts({ definition: { ...definition, checks: [counterparty] } });
    const { result: r } = await runCheck(
      { issueId: '10012', trigger: 'manual', as: 'user', persist: false },
      ports,
    );
    expect(ports.getApprovals).not.toHaveBeenCalled();
    expect(r.dataRead).toEqual(['fields', 'attachmentMeta']);
  });

  it('gives not-a-request when there is no request type, and writes no JQL summary', async () => {
    const { ports } = await fakePorts({ requestTypeId: null, definition });
    const { result: r } = await runCheck(
      { issueId: '10012', trigger: 'manual', as: 'user', persist: true },
      ports,
    );
    expect(r.overall).toBe('not-a-request');
    expect(ports.setIssueProperty).not.toHaveBeenCalled();
  });

  it('gives no-definition when the request type has no definition', async () => {
    const { ports } = await fakePorts({ requestTypeId: '99', definition });
    const { result: r } = await runCheck(
      { issueId: '10012', trigger: 'manual', as: 'user', persist: true },
      ports,
    );
    expect(r.overall).toBe('no-definition');
    expect(ports.setIssueProperty).toHaveBeenCalledWith(
      '10012',
      READINESS_PROPERTY,
      { state: 'no-definition', flags: 0, checkedAt: jqlDateTime(r.runAt) },
      'app',
    );
  });

  it('writes nothing when persist is false', async () => {
    const { ports, kv } = await fakePorts({ definition });
    const keysBefore = [...kv.data.keys()];
    const { saved } = await runCheck(
      { issueId: '10012', trigger: 'agent', as: 'user', persist: false },
      ports,
    );
    expect(saved).toBe(false);
    expect([...kv.data.keys()]).toEqual(keysBefore);
    expect(ports.setIssueProperty).not.toHaveBeenCalled();
  });

  it('saves the result, adds it to history and writes the JQL summary', async () => {
    const { ports, store } = await fakePorts({ definition });
    const { result: r } = await runCheck(
      { issueId: '10012', trigger: 'manual', as: 'user', persist: true },
      ports,
    );
    expect(await store.getResult('10012')).toEqual(r);
    expect(await store.getHistory('10012')).toEqual([r]);
    expect(ports.setIssueProperty).toHaveBeenCalledWith(
      '10012',
      READINESS_PROPERTY,
      // Counterparty empty and no finance approval: two flags.
      { state: 'attention', flags: 2, checkedAt: '2026-12-10T02:00:00+00:00' },
      'app',
    );
  });
});

describe('persistResult (data-model.md ResultHistory and the overlapping-run rule)', () => {
  it('keeps at most 10 results, newest runAt first', async () => {
    const { ports, store } = await fakePorts();
    const times = minutes(12);
    for (const t of times) await persistResult(result(t), ports);

    const history = await store.getHistory('10012');
    expect(history).toHaveLength(10);
    expect(history.map((h) => h.runAt)).toEqual([...times].reverse().slice(0, 10));
    expect((await store.getResult('10012'))?.runAt).toBe(times[11]);
  });

  it('never lets an overlapping older run overwrite a newer stored result', async () => {
    const { ports, store } = await fakePorts();
    const [older, newer] = minutes(2) as [string, string];

    expect(await persistResult(result(newer, { overall: 'ready', flagCount: 0 }), ports)).toBe(
      true,
    );
    // The older run finishes second.
    expect(await persistResult(result(older), ports)).toBe(false);

    expect((await store.getResult('10012'))?.runAt).toBe(newer);
    expect((await store.getHistory('10012')).map((h) => h.runAt)).toEqual([newer, older]);
    // The JQL summary was written once, for the winner only.
    expect(ports.setIssueProperty).toHaveBeenCalledTimes(1);
    expect(ports.setIssueProperty).toHaveBeenCalledWith(
      '10012',
      READINESS_PROPERTY,
      { state: 'ready', flags: 0, checkedAt: jqlDateTime(newer) },
      'app',
    );
  });

  it('places a late older run in its right spot in history', async () => {
    const { ports, store } = await fakePorts();
    const [a, b, c] = minutes(3) as [string, string, string];
    await persistResult(result(a), ports);
    await persistResult(result(c), ports);
    await persistResult(result(b), ports);
    expect((await store.getHistory('10012')).map((h) => h.runAt)).toEqual([c, b, a]);
  });

  it('compares run times as instants, not as text', async () => {
    const { ports, store } = await fakePorts();
    // 10:00+08:00 is 02:00Z; 03:00Z is later even though "03" < "10" as text.
    await persistResult(result('2026-12-10T10:00:00+08:00'), ports);
    expect(await persistResult(result('2026-12-10T03:00:00.000Z'), ports)).toBe(true);
    expect((await store.getResult('10012'))?.runAt).toBe('2026-12-10T03:00:00.000Z');
  });
});

describe('snapshot helpers', () => {
  it('lists the referenced fields of enabled checks only, sorted and unique', () => {
    const def: DefinitionOfReady = {
      ...definition,
      checks: [
        counterparty,
        { ...counterparty, id: 'dup' },
        {
          ...finance,
          params: { ...finance.params, condition: 'valueAbove', valueFieldId: 'customfield_10100' },
        } as CheckConfig,
        {
          id: 'deadline',
          type: 'deadline',
          title: 'Deadline',
          owedBy: 'Requester',
          fixHint: 'Set it.',
          enabled: true,
          params: {},
        },
        { ...counterparty, id: 'off', enabled: false, params: { fieldId: 'x', fieldName: 'x' } },
      ],
    };
    expect(referencedFields(def)).toEqual(['customfield_10100', 'customfield_10101', 'duedate']);
    expect(referencedFields(null)).toEqual([]);
  });

  it('knows when JSM approvals are needed', () => {
    expect(needsJsmApprovals(definition)).toBe(true);
    expect(needsJsmApprovals({ ...definition, checks: [counterparty] })).toBe(false);
    expect(needsJsmApprovals(null)).toBe(false);
  });

  it('computes today in the configured time zone', () => {
    const now = new Date('2026-12-09T20:00:00.000Z');
    expect(todayIn(now, 'Asia/Shanghai')).toBe('2026-12-10');
    expect(todayIn(now, 'America/Los_Angeles')).toBe('2026-12-09');
    expect(todayIn(now, 'Not/AZone')).toBe('2026-12-09');
  });
});

describe('version', () => {
  it('matches package.json', () => {
    // Read from disk, not imported: importing package.json makes tsc treat it as an input and
    // skip emitting anything, which breaks the Forge bundler.
    const pkg = JSON.parse(readFileSync(resolve(__dirname, '../../../package.json'), 'utf8')) as {
      version: string;
    };
    expect(ENGINE_VERSION).toBe(pkg.version);
  });
});

describe('jqlDateTime', () => {
  it('drops milliseconds and writes UTC as +00:00, the format Jira indexes', () => {
    expect(jqlDateTime('2026-12-07T10:46:27.911Z')).toBe('2026-12-07T10:46:27+00:00');
    expect(jqlDateTime('2026-12-07T18:46:27.000+08:00')).toBe('2026-12-07T10:46:27+00:00');
  });
});
