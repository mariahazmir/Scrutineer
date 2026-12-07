import { describe, expect, it, vi } from 'vitest';

vi.mock('@forge/kvs', () => ({ kvs: {} }));
vi.mock('@forge/api', () => ({ default: {}, route: () => '' }));

import type { CheckConfig, DefinitionOfReady } from '../../../src/engine/types';
import { OVERRIDE_NOTE_MAX } from '../../../src/engine/types';
import { AppError } from '../../../src/errors';
import {
  AGENT_PERMISSION,
  MESSAGES,
  removeOverride,
  setOverride,
} from '../../../src/service/overrides';
import { runCheck } from '../../../src/service/runCheck';
import { fakePorts, SETTINGS } from './fakePorts';

const finance: CheckConfig = {
  id: 'finance-approval',
  type: 'requiredField',
  title: 'Finance approval recorded',
  owedBy: 'Approver',
  fixHint: 'Ask Finance to approve.',
  enabled: true,
  params: { fieldId: 'customfield_200', fieldName: 'Finance approval' },
};

const disabled: CheckConfig = { ...finance, id: 'old-check', enabled: false };

const definition: DefinitionOfReady = {
  requestTypeId: '25',
  name: 'Vendor contract',
  version: 1,
  checks: [finance, disabled],
  updatedAt: '2026-12-08T09:00:00+08:00',
  updatedBy: 'admin',
};

const base = { issueId: '10012', checkId: 'finance-approval', by: 'agent-1' };

async function expectAppError(promise: Promise<unknown>, code: string, message?: string) {
  const error = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(AppError);
  expect((error as AppError).code).toBe(code);
  if (message) expect((error as AppError).message).toBe(message);
  return error as AppError;
}

describe('setOverride', () => {
  it('stores an active override with a trimmed note and a log entry', async () => {
    const { ports, store } = await fakePorts({
      definition,
      times: ['2026-12-11T03:00:00.000Z'],
    });
    const override = await setOverride({ ...base, note: '  CFO approved by phone  ' }, ports);

    expect(override).toEqual({
      issueId: '10012',
      checkId: 'finance-approval',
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
    });
    expect(await store.getOverride('10012', 'finance-approval')).toEqual(override);
    expect(ports.hasProjectPermission).toHaveBeenCalledWith(SETTINGS.projectKey, AGENT_PERMISSION);
    expect(ports.getRequest).toHaveBeenCalledWith('10012', 'user');
  });

  it.each([
    ['an empty note', ''],
    ['a blank note', '   '],
  ])('refuses %s with a note detail', async (_label, note) => {
    const { ports, store } = await fakePorts({ definition });
    const error = await expectAppError(
      setOverride({ ...base, note }, ports),
      'VALIDATION',
      MESSAGES.noteRequired,
    );
    expect(error.details).toEqual([
      { checkId: 'finance-approval', field: 'note', message: MESSAGES.noteRequired },
    ]);
    expect(await store.getOverride('10012', 'finance-approval')).toBeUndefined();
  });

  it('accepts a note of exactly the maximum length and refuses one character more', async () => {
    const { ports } = await fakePorts({ definition });
    await expect(
      setOverride({ ...base, note: 'x'.repeat(OVERRIDE_NOTE_MAX) }, ports),
    ).resolves.toMatchObject({ active: true });
    await expectAppError(
      setOverride({ ...base, note: 'x'.repeat(OVERRIDE_NOTE_MAX + 1) }, ports),
      'VALIDATION',
      MESSAGES.noteTooLong,
    );
  });

  it('refuses callers who are not service desk agents', async () => {
    const { ports, store } = await fakePorts({ definition, isAgent: false });
    await expectAppError(
      setOverride({ ...base, note: 'ok' }, ports),
      'FORBIDDEN',
      MESSAGES.notAgent,
    );
    expect(await store.getOverride('10012', 'finance-approval')).toBeUndefined();
  });

  it('refuses checks that are not in the definition, or are turned off', async () => {
    const { ports } = await fakePorts({ definition });
    await expectAppError(
      setOverride({ ...base, checkId: 'nope', note: 'ok' }, ports),
      'NOT_FOUND',
      MESSAGES.unknownCheck,
    );
    await expectAppError(
      setOverride({ ...base, checkId: 'old-check', note: 'ok' }, ports),
      'NOT_FOUND',
    );
    await expectAppError(
      setOverride({ ...base, checkId: 'Not A Slug', note: 'ok' }, ports),
      'VALIDATION',
    );
  });

  it('needs settings', async () => {
    const { ports } = await fakePorts({ settings: null, definition });
    await expectAppError(setOverride({ ...base, note: 'ok' }, ports), 'NOT_CONFIGURED');
  });

  it('setting again after a removal keeps the whole log', async () => {
    const { ports } = await fakePorts({
      definition,
      times: ['2026-12-11T03:00:00.000Z', '2026-12-11T04:00:00.000Z', '2026-12-11T05:00:00.000Z'],
    });
    await setOverride({ ...base, note: 'first' }, ports);
    await removeOverride({ ...base, by: 'agent-2' }, ports);
    const again = await setOverride({ ...base, note: 'second' }, ports);

    expect(again).toMatchObject({ active: true, note: 'second', at: '2026-12-11T05:00:00.000Z' });
    expect(again.removedBy).toBeUndefined();
    expect(again.log.map((e) => [e.action, e.by])).toEqual([
      ['set', 'agent-1'],
      ['removed', 'agent-2'],
      ['set', 'agent-1'],
    ]);
  });
});

describe('removeOverride', () => {
  it('deactivates the override and records who removed it and when', async () => {
    const { ports, store } = await fakePorts({
      definition,
      times: ['2026-12-11T03:00:00.000Z', '2026-12-11T04:00:00.000Z'],
    });
    await setOverride({ ...base, note: 'CFO approved by phone' }, ports);
    const removed = await removeOverride({ ...base, by: 'agent-2' }, ports);

    expect(removed).toMatchObject({
      active: false,
      note: 'CFO approved by phone',
      removedBy: 'agent-2',
      removedAt: '2026-12-11T04:00:00.000Z',
    });
    expect(removed.log).toHaveLength(2);
    expect(removed.log[1]).toEqual({
      action: 'removed',
      by: 'agent-2',
      at: '2026-12-11T04:00:00.000Z',
    });
    expect(await store.getOverride('10012', 'finance-approval')).toEqual(removed);
  });

  it('refuses when there is no active override', async () => {
    const { ports } = await fakePorts({ definition });
    await expectAppError(removeOverride(base, ports), 'NOT_FOUND', MESSAGES.noOverride);
  });

  it('refuses callers who are not service desk agents', async () => {
    const { ports } = await fakePorts({ definition, isAgent: false });
    await expectAppError(removeOverride(base, ports), 'FORBIDDEN');
  });

  it('can clear an override on a check that has left the definition', async () => {
    const { ports, store } = await fakePorts({ definition });
    await store.putOverride({
      issueId: '10012',
      checkId: 'gone-check',
      active: true,
      by: 'agent-1',
      at: '2026-12-01T00:00:00.000Z',
      note: 'old',
      log: [],
    });
    await expect(removeOverride({ ...base, checkId: 'gone-check' }, ports)).resolves.toMatchObject({
      active: false,
    });
  });
});

describe('overrides through runCheck', () => {
  it('an override makes the flag overridden; removing it flags again', async () => {
    const { ports } = await fakePorts({
      definition,
      times: [
        '2026-12-11T03:00:00.000Z',
        '2026-12-11T03:00:01.000Z',
        '2026-12-11T04:00:00.000Z',
        '2026-12-11T04:00:01.000Z',
      ],
    });
    const run = () =>
      runCheck({ issueId: '10012', trigger: 'manual', as: 'user', persist: true }, ports);

    await setOverride({ ...base, note: 'CFO approved by phone' }, ports);
    const first = await run();
    expect(first.result.overall).toBe('ready');
    expect(first.result.outcomes[0]).toMatchObject({
      outcome: 'overridden',
      override: { by: 'agent-1', note: 'CFO approved by phone' },
    });

    await removeOverride({ ...base, by: 'agent-2' }, ports);
    const second = await run();
    expect(second.result.overall).toBe('attention');
    expect(second.result.flagCount).toBe(1);
  });
});
