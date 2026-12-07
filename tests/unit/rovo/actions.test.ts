/** T085/T086: the Rovo action handlers, with fake ports. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@forge/kvs', () => ({ kvs: {} }));
vi.mock('@forge/api', () => ({ default: {}, route: () => '' }));

import { ROVO_DISCLAIMER } from '../../../src/contracts/rovo';
import type { CheckConfig, DefinitionOfReady } from '../../../src/engine/types';
import { AppError } from '../../../src/errors';
import {
  explainDefinitionOfReady,
  issueKeyFrom,
  matchRequestTypes,
  runScrutineeringCheck,
} from '../../../src/rovo/actions';
import { fakePorts, type FakeOptions } from '../service/fakePorts';

const counterparty: CheckConfig = {
  id: 'counterparty',
  type: 'requiredField',
  title: 'Counterparty filled in',
  owedBy: 'Requester',
  fixHint: 'Fill it in.',
  enabled: true,
  params: { fieldId: 'customfield_10101', fieldName: 'Counterparty' },
};
const reviewer: CheckConfig = {
  id: 'reviewer',
  type: 'reviewerAssigned',
  title: 'Reviewer assigned',
  owedBy: 'Preparer',
  fixHint: 'Assign it.',
  enabled: true,
  params: {},
};

const definition: DefinitionOfReady = {
  requestTypeId: '25',
  name: 'Vendor contract',
  version: 2,
  checks: [counterparty, reviewer],
  updatedAt: '2026-12-08T09:00:00+08:00',
  updatedBy: 'admin',
};

const TYPES = [
  { id: '25', name: 'Request a contract review', issueTypeId: '1' },
  { id: '26', name: 'NDA', issueTypeId: '1' },
  { id: '27', name: 'Employment contract', issueTypeId: '1' },
];

const CONTEXT = { principal: { accountId: 'acc-me' } };

async function setup(options: FakeOptions = {}) {
  return fakePorts({
    definition,
    requestTypes: TYPES,
    issue: { fields: { customfield_10101: 'Acme' } },
    ...options,
  });
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('issueKeyFrom', () => {
  it('takes the input first, then the issue the agent is open on, upper-cased', () => {
    expect(issueKeyFrom({ issueKey: ' clsd-8 ' })).toBe('CLSD-8');
    expect(issueKeyFrom({ context: { jira: { issueKey: 'CLSD-7' } } })).toBe('CLSD-7');
    expect(issueKeyFrom({ issueKey: '', context: { jira: { issueKey: 'CLSD-7' } } })).toBe('CLSD-7');
    expect(issueKeyFrom({})).toBeNull();
    expect(issueKeyFrom(undefined)).toBeNull();
  });
});

describe('runScrutineeringCheck', () => {
  it('runs the check as the user and does not save it', async () => {
    const { ports } = await setup();
    const out = await runScrutineeringCheck({ issueKey: 'CLSD-12' }, CONTEXT, ports);
    expect(out).toMatchObject({
      issueKey: 'CLSD-12',
      overall: 'attention',
      flagCount: 1,
      requestType: 'Request a contract review',
      flags: [{ check: 'Reviewer assigned', owedBy: 'Preparer', fix: 'Assign it.' }],
      passed: ['Counterparty filled in'],
      persisted: false,
      lastSavedResultAt: null,
      disclaimer: ROVO_DISCLAIMER,
    });
    expect(ports.getIssue.mock.calls.every((c) => c[2] === 'user')).toBe(true);
    expect(ports.setIssueProperty).not.toHaveBeenCalled();
    expect(await ports.store.getResult('10012')).toBeUndefined();
    expect(ports.canBrowseIssue).not.toHaveBeenCalled();
  });

  it('includes when the last saved result was', async () => {
    const { ports, store } = await setup();
    await store.putResult({
      issueId: '10012',
      issueKey: 'CLSD-12',
      overall: 'ready',
      flagCount: 0,
      outcomes: [],
      runAt: '2026-12-09T01:00:00.000Z',
      trigger: 'manual',
      privacyMode: false,
      definitionVersion: 2,
      dataRead: [],
      engineVersion: 'x',
    });
    const out = await runScrutineeringCheck({ issueKey: 'CLSD-12' }, CONTEXT, ports);
    expect(out).toMatchObject({ lastSavedResultAt: '2026-12-09T01:00:00.000Z' });
  });

  it('names who overrode a check', async () => {
    const { ports, store } = await setup({ names: { 'acc-dana': 'Dana Reviewer' } });
    await store.putOverride({
      issueId: '10012',
      checkId: 'reviewer',
      active: true,
      by: 'acc-dana',
      at: '2026-12-09T01:00:00.000Z',
      note: 'Dana will take it',
      log: [],
    });
    const out = await runScrutineeringCheck({ issueKey: 'CLSD-12' }, CONTEXT, ports);
    expect(out).toMatchObject({
      flagCount: 0,
      overridden: [{ check: 'Reviewer assigned', by: 'Dana Reviewer', note: 'Dana will take it' }],
    });
  });

  it('uses the issue the agent is open on when no key is given', async () => {
    const { ports } = await setup();
    const out = await runScrutineeringCheck({ context: { jira: { issueKey: 'CLSD-12' } } }, CONTEXT, ports);
    expect(out).toMatchObject({ issueKey: 'CLSD-12' });
  });

  it('asks for a key when there is none', async () => {
    const { ports } = await setup();
    expect(await runScrutineeringCheck({}, CONTEXT, ports)).toMatchObject({ error: 'MISSING_INPUT' });
  });

  it('says when the app is not set up', async () => {
    const { ports } = await setup({ settings: null });
    expect(await runScrutineeringCheck({ issueKey: 'CLSD-12' }, CONTEXT, ports)).toMatchObject({
      error: 'NOT_CONFIGURED',
    });
  });

  it.each([
    ['missing (404)', new AppError('NOT_FOUND', 'x', undefined, 404)],
    ['hidden (403)', new AppError('FORBIDDEN', 'x', undefined, 403)],
  ])('gives one answer for a ticket that is %s, and reads nothing else', async (_, error) => {
    const { ports } = await setup();
    ports.getIssue.mockRejectedValue(error);
    const out = await runScrutineeringCheck({ issueKey: 'CLSD-99' }, CONTEXT, ports);
    expect(out).toEqual({
      error: 'NOT_VISIBLE_OR_NOT_FOUND',
      message: 'Scrutineer cannot find that request, or you do not have access to it.',
      disclaimer: ROVO_DISCLAIMER,
    });
    expect(ports.getRequest).not.toHaveBeenCalled();
    expect(ports.canBrowseIssue).not.toHaveBeenCalled();
  });

  it('treats a malformed key like a missing ticket, without calling Jira', async () => {
    const { ports } = await setup();
    const out = await runScrutineeringCheck({ issueKey: '../../rest/api/3/myself' }, CONTEXT, ports);
    expect(out).toMatchObject({ error: 'NOT_VISIBLE_OR_NOT_FOUND' });
    expect(ports.getIssue).not.toHaveBeenCalled();
  });

  describe('when Jira cannot be called as the user (R7 fallback)', () => {
    const noUser = [new Error('no user token'), new AppError('FORBIDDEN', 'x', undefined, 401)];

    it.each(noUser)('reads as the app after checking the user may browse it (%s)', async (error) => {
      const { ports } = await setup();
      ports.getIssue.mockImplementation(async (id, fields, as) => {
        if (as === 'user') throw error;
        return { id: '10012', key: 'CLSD-12', projectKey: 'CLSD', statusId: '1', assigneeAccountId: null, attachments: [], fields: { customfield_10101: 'Acme' } };
      });
      const out = await runScrutineeringCheck({ issueKey: 'CLSD-12' }, CONTEXT, ports);
      expect(ports.canBrowseIssue).toHaveBeenCalledWith('acc-me', '10012');
      expect(out).toMatchObject({ issueKey: 'CLSD-12', flagCount: 1 });
      expect(ports.getRequest.mock.calls.every((c) => c[1] === 'app')).toBe(true);
    });

    it('reveals nothing when the user may not browse it', async () => {
      const { ports } = await setup({ canBrowse: false });
      ports.getIssue.mockImplementation(async (id, fields, as) => {
        if (as === 'user') throw new Error('no user token');
        return { id: '10012', key: 'CLSD-12', projectKey: 'CLSD', statusId: '1', assigneeAccountId: null, attachments: [], fields: {} };
      });
      const out = await runScrutineeringCheck({ issueKey: 'CLSD-12' }, CONTEXT, ports);
      expect(out).toMatchObject({ error: 'NOT_VISIBLE_OR_NOT_FOUND' });
      expect(ports.getRequest).not.toHaveBeenCalled();
    });

    it('reveals nothing when there is no user in the context', async () => {
      const { ports } = await setup();
      ports.getIssue.mockRejectedValueOnce(new Error('no user token'));
      const out = await runScrutineeringCheck({ issueKey: 'CLSD-12' }, {}, ports);
      expect(out).toMatchObject({ error: 'NOT_VISIBLE_OR_NOT_FOUND' });
    });

    it('never takes the user from the inputs', async () => {
      const { ports } = await setup();
      ports.getIssue.mockImplementation(async (id, fields, as) => {
        if (as === 'user') throw new Error('no user token');
        return { id: '10012', key: 'CLSD-12', projectKey: 'CLSD', statusId: '1', assigneeAccountId: null, attachments: [], fields: {} };
      });
      const payload = { issueKey: 'CLSD-12', accountId: 'acc-admin' } as never;
      await runScrutineeringCheck(payload, CONTEXT, ports);
      expect(ports.canBrowseIssue).toHaveBeenCalledWith('acc-me', '10012');
    });
  });

  it('says when the issue is not a service request', async () => {
    const { ports } = await setup({ requestTypeId: null });
    expect(await runScrutineeringCheck({ issueKey: 'CLSD-12' }, CONTEXT, ports)).toMatchObject({
      error: 'NOT_A_REQUEST',
    });
  });

  it('names the request type that has no definition', async () => {
    const { ports } = await setup({ requestTypeId: '26' });
    expect(await runScrutineeringCheck({ issueKey: 'CLSD-12' }, CONTEXT, ports)).toMatchObject({
      error: 'NO_DEFINITION',
      requestType: 'NDA',
      message: 'There is no definition of ready for "NDA" yet. A Jira admin can add one in the Scrutineer settings.',
    });
  });

  it('falls back to the definition name when request types cannot be listed', async () => {
    const { ports } = await setup();
    ports.listRequestTypes.mockRejectedValue(new Error('down'));
    expect(await runScrutineeringCheck({ issueKey: 'CLSD-12' }, CONTEXT, ports)).toMatchObject({
      requestType: 'Vendor contract',
    });
  });

  it('turns an unexpected failure into a plain error, never a throw', async () => {
    const { ports } = await setup();
    ports.getRequest.mockRejectedValue(new AppError('UPSTREAM', 'x', undefined, 500));
    expect(await runScrutineeringCheck({ issueKey: 'CLSD-12' }, CONTEXT, ports)).toMatchObject({
      error: 'UNAVAILABLE',
      disclaimer: ROVO_DISCLAIMER,
    });
  });
});

describe('matchRequestTypes', () => {
  const types = [
    { id: '25', names: ['Request a contract review', 'Vendor contract'] },
    { id: '26', names: ['NDA'] },
    { id: '27', names: ['Employment contract'] },
    { id: '28', names: ['NDA renewal'] },
  ];
  const ids = (q: string) => matchRequestTypes(q, types).map((t) => t.id);

  it('prefers an exact name, ignoring case and spacing', () => {
    expect(ids('nda')).toEqual(['26']);
    expect(ids('  Vendor   CONTRACT ')).toEqual(['25']);
  });

  it('then matches by prefix on either name', () => {
    expect(ids('vendor')).toEqual(['25']);
    expect(ids('employ')).toEqual(['27']);
  });

  it('then by "contains", which can give several', () => {
    expect(ids('contract')).toEqual(['25', '27']);
  });

  it('gives nothing for no match or an empty name', () => {
    expect(ids('lease')).toEqual([]);
    expect(ids('  ')).toEqual([]);
  });
});

describe('explainDefinitionOfReady', () => {
  it('explains a definition by request type name', async () => {
    const { ports } = await setup();
    const out = await explainDefinitionOfReady({ requestTypeName: 'vendor' }, CONTEXT, ports);
    expect(out).toMatchObject({
      requestType: 'Request a contract review',
      version: 2,
      rules: [
        { title: 'Counterparty filled in', owedBy: 'Requester', enabled: true, plain: 'Requires the Counterparty field to be filled in.' },
        { title: 'Reviewer assigned', owedBy: 'Preparer', enabled: true, plain: 'Requires an assignee or a named reviewer.' },
      ],
      disclaimer: ROVO_DISCLAIMER,
    });
  });

  it('lists candidates when several types match', async () => {
    const { ports } = await setup();
    expect(await explainDefinitionOfReady({ requestTypeName: 'contract' }, CONTEXT, ports)).toMatchObject({
      error: 'SEVERAL_MATCHES',
      candidates: ['Request a contract review', 'Employment contract'],
    });
  });

  it('says when nothing matches, and lists the types that have definitions', async () => {
    const { ports } = await setup();
    expect(await explainDefinitionOfReady({ requestTypeName: 'lease' }, CONTEXT, ports)).toMatchObject({
      error: 'NO_MATCH',
      message: 'No request type matches "lease".',
      candidates: ['Request a contract review'],
    });
  });

  it('names a matching type that has no definition', async () => {
    const { ports } = await setup();
    expect(await explainDefinitionOfReady({ requestTypeName: 'NDA' }, CONTEXT, ports)).toMatchObject({
      error: 'NO_DEFINITION',
      requestType: 'NDA',
    });
  });

  it('lists request types as the app when the user call is not possible', async () => {
    const { ports } = await setup();
    ports.listRequestTypes.mockImplementation(async (_desk, as) => {
      if (as === 'user') throw new Error('no user token');
      return TYPES;
    });
    expect(await explainDefinitionOfReady({ requestTypeName: 'vendor' }, CONTEXT, ports)).toMatchObject({
      requestType: 'Request a contract review',
    });
  });

  it('explains the definition for an issue, with the same access rules', async () => {
    const { ports } = await setup();
    expect(await explainDefinitionOfReady({ issueKey: 'CLSD-12' }, CONTEXT, ports)).toMatchObject({
      requestType: 'Request a contract review',
    });
    ports.getIssue.mockRejectedValue(new AppError('FORBIDDEN', 'x', undefined, 403));
    expect(await explainDefinitionOfReady({ issueKey: 'CLSD-12' }, CONTEXT, ports)).toMatchObject({
      error: 'NOT_VISIBLE_OR_NOT_FOUND',
    });
  });

  it('prefers the request type name over the issue it is open on', async () => {
    const { ports } = await setup();
    const out = await explainDefinitionOfReady(
      { requestTypeName: 'NDA', context: { jira: { issueKey: 'CLSD-12' } } },
      CONTEXT,
      ports,
    );
    expect(out).toMatchObject({ error: 'NO_DEFINITION', requestType: 'NDA' });
    expect(ports.getIssue).not.toHaveBeenCalled();
  });

  it('asks which request or type when neither is given', async () => {
    const { ports } = await setup();
    expect(await explainDefinitionOfReady({}, CONTEXT, ports)).toMatchObject({ error: 'MISSING_INPUT' });
  });

  it('says when the app is not set up', async () => {
    const { ports } = await setup({ settings: null });
    expect(await explainDefinitionOfReady({ requestTypeName: 'NDA' }, CONTEXT, ports)).toMatchObject({
      error: 'NOT_CONFIGURED',
    });
  });
});
