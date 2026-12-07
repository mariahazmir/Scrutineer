import { describe, expect, it, vi } from 'vitest';

vi.mock('@forge/kvs', () => ({ kvs: {} }));
vi.mock('@forge/api', () => ({ default: {}, route: () => '' }));

import type { CheckConfig, DefinitionOfReady } from '../../../src/engine/types';
import {
  handleIssueUpdated,
  shouldRun,
  type IssueUpdatedEvent,
} from '../../../src/triggers/onIssueUpdated';
import { fakePorts, SETTINGS } from '../service/fakePorts';

const toReady = (extra: Partial<IssueUpdatedEvent> = {}): IssueUpdatedEvent => ({
  issue: { id: '10012', key: 'CLSD-12', fields: { project: { key: 'CLSD' } } },
  changelog: {
    items: [{ field: 'status', fieldId: 'status', to: SETTINGS.readyStatusId }],
  },
  ...extra,
});

describe('shouldRun', () => {
  it('runs when the status changed to the ready status in the configured project', () => {
    expect(shouldRun(toReady(), SETTINGS)).toBe(true);
  });

  it('accepts a numeric "to" and an event without project fields (uses the issue key)', () => {
    expect(
      shouldRun(
        {
          issue: { id: 10012, key: 'CLSD-12' },
          changelog: { items: [{ field: 'status', to: Number(SETTINGS.readyStatusId) }] },
        },
        SETTINGS,
      ),
    ).toBe(true);
  });

  it.each([
    ['another field changed', { changelog: { items: [{ field: 'summary', to: null }] } }],
    ['a different status', { changelog: { items: [{ field: 'status', to: '3' }] } }],
    ['no changelog', { changelog: undefined }],
    [
      'another project',
      { issue: { id: '10012', key: 'IT-12', fields: { project: { key: 'IT' } } } },
    ],
    ['a bad issue ID', { issue: { id: 'abc', key: 'CLSD-1' } }],
  ])('does not run for %s', (_label, extra) => {
    expect(shouldRun(toReady(extra as Partial<IssueUpdatedEvent>), SETTINGS)).toBe(false);
  });

  it('does not run without settings or without a ready status', () => {
    expect(shouldRun(toReady(), null)).toBe(false);
    expect(shouldRun(toReady(), { ...SETTINGS, readyStatusId: '' })).toBe(false);
  });
});

const flagging: CheckConfig = {
  id: 'counterparty',
  type: 'requiredField',
  title: 'Counterparty filled in',
  owedBy: 'Requester',
  fixHint: 'Fill it in.',
  enabled: true,
  params: { fieldId: 'customfield_1', fieldName: 'Counterparty' },
};

const definition: DefinitionOfReady = {
  requestTypeId: '25',
  name: 'Vendor',
  version: 1,
  checks: [flagging],
  updatedAt: '2026-12-08T00:00:00.000Z',
  updatedBy: 'admin',
};

describe('handleIssueUpdated', () => {
  it('runs as the app, stores an automatic result and posts one internal comment', async () => {
    const { ports, store } = await fakePorts({ definition });
    const outcome = await handleIssueUpdated(toReady(), ports);

    expect(outcome).toEqual({ ran: true, overall: 'attention', commented: true, saved: true });
    expect(ports.getRequest).toHaveBeenCalledWith('10012', 'app');
    expect(await store.getResult('10012')).toMatchObject({ trigger: 'auto', flagCount: 1 });
    expect((await store.getResult('10012'))?.runBy).toBeUndefined();
    expect(ports.addInternalComment).toHaveBeenCalledTimes(1);
    const [issueId, body, as] = ports.addInternalComment.mock.calls[0] as unknown as [
      string,
      string,
      string,
    ];
    expect(issueId).toBe('10012');
    expect(as).toBe('app');
    expect(body).toContain('Scrutineer: Needs attention (1)');
    expect(body).toContain('• Counterparty filled in:');
  });

  it('does not comment when the result is ready', async () => {
    const { ports } = await fakePorts({
      definition,
      issue: { fields: { customfield_1: 'Acme Ltd' } },
    });
    const outcome = await handleIssueUpdated(toReady(), ports);
    expect(outcome).toMatchObject({ ran: true, overall: 'ready', commented: false });
    expect(ports.addInternalComment).not.toHaveBeenCalled();
  });

  it('does nothing for other updates', async () => {
    const { ports, store } = await fakePorts({ definition });
    const outcome = await handleIssueUpdated(
      toReady({ changelog: { items: [{ field: 'summary' }] } }),
      ports,
    );
    expect(outcome).toEqual({ ran: false });
    expect(ports.getIssue).not.toHaveBeenCalled();
    expect(await store.getResult('10012')).toBeUndefined();
  });

  it('does not comment when a newer run already won', async () => {
    const { ports, store } = await fakePorts({ definition, times: ['2026-12-14T01:00:00.000Z'] });
    await store.putResult({
      issueId: '10012',
      issueKey: 'CLSD-12',
      overall: 'ready',
      flagCount: 0,
      outcomes: [],
      runAt: '2026-12-14T02:00:00.000Z',
      trigger: 'manual',
      privacyMode: false,
      definitionVersion: 1,
      dataRead: [],
      engineVersion: '0',
    });
    const outcome = await handleIssueUpdated(toReady(), ports);
    expect(outcome).toMatchObject({ ran: true, saved: false, commented: false });
    expect(ports.addInternalComment).not.toHaveBeenCalled();
  });

  it('never throws: a failed run is logged and reported as not run', async () => {
    const { ports } = await fakePorts({ definition });
    ports.getIssue.mockRejectedValueOnce(new Error('boom'));
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(handleIssueUpdated(toReady(), ports)).resolves.toEqual({ ran: false });
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});
