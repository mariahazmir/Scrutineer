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

import type { DefinitionOfReady } from '../../../src/engine/types';
import { getHistory, getPanelState, issueFrom, runPanelCheck } from '../../../src/resolvers/panel';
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
