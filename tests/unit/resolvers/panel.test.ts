import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@forge/kvs', () => ({ kvs: {} }));
vi.mock('@forge/api', () => ({ default: {}, route: () => '' }));
vi.mock('@forge/resolver', () => ({
  default: class {
    define() {}
    getDefinitions() {
      return {};
    }
  },
}));

import type { DefinitionOfReady, ReadinessResult } from '../../../src/engine/types';
import {
  getHistory,
  getPanelState,
  issueFrom,
  removePanelOverride,
  runPanelCheck,
  setPanelOverride,
} from '../../../src/resolvers/panel';
import { AppError } from '../../../src/errors';
import { fakePorts } from '../service/fakePorts';

const context = { accountId: 'acc-sam', extension: { issue: { id: '10012', key: 'CLSD-12' } } };

const definition: DefinitionOfReady = {
  requestTypeId: '25',
  name: 'Vendor',
  version: 2,
  checks: [
    {
      id: 'deadline',
      type: 'deadline',
      title: 'Deadline',
      owedBy: 'Requester',
      fixHint: 'Set it.',
      enabled: true,
      params: {},
    },
  ],
  updatedAt: '2026-12-08T09:00:00+08:00',
  updatedBy: 'admin',
};

beforeEach(() => vi.clearAllMocks());

describe('issueFrom', () => {
  it('reads the issue from the Forge context', () => {
    expect(issueFrom(context)).toEqual({ issueId: '10012', issueKey: 'CLSD-12' });
    expect(issueFrom({ extension: { issue: { id: 10012, key: 'CLSD-12' } } }).issueId).toBe(
      '10012',
    );
  });

  it('refuses a context without a numeric issue ID', () => {
    expect(() => issueFrom({})).toThrow();
    expect(() => issueFrom({ extension: { issue: { id: 'CLSD-12' } } })).toThrow();
  });
});

describe('getPanelState', () => {
  it('reports not configured, without failing', async () => {
    const { ports } = await fakePorts({ settings: null });
    const state = await getPanelState(context, ports);
    expect(state).toMatchObject({ configured: false, result: null, isRequest: true });
  });

  it('does not run the check', async () => {
    const { ports } = await fakePorts({ definition });
    await getPanelState(context, ports);
    expect(ports.getIssue).not.toHaveBeenCalled();
    expect(ports.getRequest).toHaveBeenCalledWith('10012', 'user');
  });

  it('flags a definition that changed since the stored result', async () => {
    const { ports, store } = await fakePorts({ definition });
    await runPanelCheck(context, ports);
    expect((await getPanelState(context, ports)).definitionChanged).toBe(false);

    await store.saveDefinition({ ...definition, version: 3 });
    const state = await getPanelState(context, ports);
    expect(state.definitionChanged).toBe(true);
    expect(state.definition?.version).toBe(3);
    expect(state.result?.definitionVersion).toBe(2);
  });

  it('marks issues that are not service requests', async () => {
    const { ports } = await fakePorts({ requestTypeId: null });
    const state = await getPanelState(context, ports);
    expect(state).toMatchObject({ isRequest: false, definition: null });
  });
});

describe('runPanelCheck', () => {
  it('runs as the user, records who ran it and saves the result', async () => {
    const { ports, store } = await fakePorts({ definition });
    const { result } = await runPanelCheck(context, ports);
    expect(result).toMatchObject({ trigger: 'manual', runBy: 'acc-sam', issueId: '10012' });
    expect(ports.getIssue).toHaveBeenCalledWith('10012', ['duedate'], 'user');
    expect(await store.getResult('10012')).toEqual(result);
  });
});

describe('getHistory', () => {
  it('checks the user can see the issue, then returns history', async () => {
    const { ports } = await fakePorts({ definition });
    await runPanelCheck(context, ports);
    const { history } = await getHistory(context, ports);
    expect(history).toHaveLength(1);
    expect(ports.getRequest).toHaveBeenLastCalledWith('10012', 'user');
  });
});

describe('canOverride', () => {
  it('is true for service desk agents on a request', async () => {
    const { ports } = await fakePorts({ definition });
    expect((await getPanelState(context, ports)).canOverride).toBe(true);
    expect(ports.hasProjectPermission).toHaveBeenCalledWith('CLSD', 'SERVICEDESK_AGENT');
  });

  it('is false for other users, when not configured, or when the lookup fails', async () => {
    const notAgent = await fakePorts({ definition, isAgent: false });
    expect((await getPanelState(context, notAgent.ports)).canOverride).toBe(false);

    const unconfigured = await fakePorts({ settings: null });
    expect((await getPanelState(context, unconfigured.ports)).canOverride).toBe(false);

    const failing = await fakePorts({ definition });
    failing.ports.hasProjectPermission.mockRejectedValueOnce(new Error('boom'));
    expect((await getPanelState(context, failing.ports)).canOverride).toBe(false);
  });
});

describe('setOverride / removeOverride resolvers', () => {
  it('overrides, re-runs as a manual check and returns the new result', async () => {
    const { ports } = await fakePorts({ definition });
    const { result } = await setPanelOverride(
      context,
      { checkId: 'deadline', note: 'Agreed with the client' },
      ports,
    );
    expect(result).toMatchObject({ overall: 'ready', trigger: 'manual', runBy: 'acc-sam' });
    expect(result.outcomes[0]).toMatchObject({
      outcome: 'overridden',
      override: { by: 'acc-sam', note: 'Agreed with the client' },
    });
    expect(await ports.store.getResult('10012')).toEqual(result);

    const after = await removePanelOverride(context, { checkId: 'deadline' }, ports);
    expect(after.result.overall).toBe('attention');
  });

  it('refuses a missing note or check id', async () => {
    const { ports } = await fakePorts({ definition });
    await expect(setPanelOverride(context, { checkId: 'deadline' }, ports)).rejects.toMatchObject({
      code: 'VALIDATION',
    });
    await expect(setPanelOverride(context, { note: 'x' }, ports)).rejects.toBeInstanceOf(AppError);
  });

  it('refuses a context with no account', async () => {
    const { ports } = await fakePorts({ definition });
    await expect(
      setPanelOverride({ extension: context.extension }, { checkId: 'deadline', note: 'x' }, ports),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});

describe('other requests the viewer cannot see (FR-083, T126)', () => {
  const named = (checkId: string, keys: string[]) => ({
    checkId,
    type: 'counterpartyHistory' as const,
    title: 'History',
    outcome: 'pass' as const,
    reason: `Earlier: ${keys.join(', ')} with Globex.`,
    evidence: keys.join(', '),
    owedBy: null,
    fixHint: null,
    info: true,
    refs: keys.map((key) => ({ key, detail: 'Globex' })),
    redacted: { reason: '2 other requests with Globex in this project.' },
  });
  const plain = {
    checkId: 'deadline',
    type: 'deadline' as const,
    title: 'Deadline',
    outcome: 'pass' as const,
    reason: 'Due on 2026-12-31.',
    owedBy: null,
    fixHint: null,
    info: false,
  };
  const stored = (runAt: string, outcomes: object[]): ReadinessResult => ({
    issueId: '10012',
    issueKey: 'CLSD-12',
    overall: 'ready',
    flagCount: 0,
    outcomes: outcomes as ReadinessResult['outcomes'],
    runAt,
    trigger: 'manual',
    privacyMode: false,
    definitionVersion: 2,
    dataRead: ['fields'],
    engineVersion: 'test',
  });

  async function panel(options: Parameters<typeof fakePorts>[0], outcomes: object[]) {
    const setup = await fakePorts({ definition, ...options });
    await setup.store.putResult(stored('2026-12-10T02:00:00.000Z', outcomes));
    return { ...setup, state: await getPanelState(context, setup.ports) };
  }

  it('shows the version without details when a named request is hidden from the viewer', async () => {
    const { state, ports } = await panel({ visibleKeys: ['CLSD-2'] }, [named('history', ['CLSD-2', 'CLSD-7']), plain]);
    const [history, deadline] = state.result!.outcomes;
    expect(history?.reason).toBe('2 other requests with Globex in this project.');
    expect(history).not.toHaveProperty('evidence');
    expect(deadline).toEqual(plain);
    expect(ports.visibleIssueKeys).toHaveBeenCalledTimes(1);
    expect(ports.visibleIssueKeys).toHaveBeenCalledWith(['CLSD-2', 'CLSD-7'], 'user');
  });

  it('shows the details when the viewer can see every named request, without sending the record', async () => {
    const { state } = await panel({}, [named('history', ['CLSD-2'])]);
    const [history] = state.result!.outcomes;
    expect(history?.reason).toBe('Earlier: CLSD-2 with Globex.');
    expect(history?.evidence).toBe('CLSD-2');
    expect(history).not.toHaveProperty('refs');
    expect(history).not.toHaveProperty('redacted');
  });

  it('looks nothing up when the result names no other request', async () => {
    const { ports } = await panel({}, [plain]);
    expect(ports.visibleIssueKeys).not.toHaveBeenCalled();
  });

  it('hides the details when the lookup fails', async () => {
    const { state } = await panel({ visibleKeys: 'fail' }, [named('history', ['CLSD-2'])]);
    expect(state.result!.outcomes[0]?.reason).toBe('2 other requests with Globex in this project.');
  });

  it('getHistory checks every run with one lookup', async () => {
    const { ports, store } = await fakePorts({ definition, visibleKeys: [] });
    await store.putHistory('10012', [
      stored('2026-12-10T02:00:00.000Z', [named('history', ['CLSD-7'])]),
      stored('2026-12-09T02:00:00.000Z', [named('history', ['CLSD-2', 'CLSD-7'])]),
    ]);
    const { history } = await getHistory(context, ports);
    expect(history.map((r) => r.outcomes[0]?.reason)).toEqual([
      '2 other requests with Globex in this project.',
      '2 other requests with Globex in this project.',
    ]);
    expect(ports.visibleIssueKeys).toHaveBeenCalledTimes(1);
    expect(ports.visibleIssueKeys).toHaveBeenCalledWith(['CLSD-7', 'CLSD-2'], 'user');
  });
});

describe('a manual run sent to the panel (T126)', () => {
  it('never carries the record of other requests to the browser', async () => {
    const { ports } = await fakePorts({ definition });
    const { result } = await runPanelCheck(context, ports);
    for (const o of result.outcomes) {
      expect(o).not.toHaveProperty('refs');
      expect(o).not.toHaveProperty('redacted');
    }
  });
});
