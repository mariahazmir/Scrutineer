/** The Jira Automation step: runs and saves the check as the app, with coarse outputs. */
import { DISCLAIMER } from '../../../src/contracts/disclaimer';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@forge/kvs', () => ({ kvs: {} }));
vi.mock('@forge/api', () => ({ default: {}, route: () => '' }));

import { runAutomationCheck } from '../../../src/automation/action';
import type { CheckConfig, DefinitionOfReady } from '../../../src/engine/types';
import { AppError } from '../../../src/errors';
import { READINESS_PROPERTY } from '../../../src/service/runCheck';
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

const setup = (options: FakeOptions = {}) => fakePorts({ definition, ...options });

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('runAutomationCheck', () => {
  it('returns the state, the count and the flagged checks with their owners', async () => {
    const { ports } = await setup();
    const out = await runAutomationCheck({ issueKey: 'CLSD-12' }, ports);
    expect(out).toEqual({
      issueKey: 'CLSD-12',
      overall: 'attention',
      flagCount: 2,
      flaggedChecks: 'Counterparty filled in (Requester); Reviewer assigned (Preparer)',
      disclaimer: DISCLAIMER,
    });
  });

  it('reads the issue as the app and saves the result, like the automatic check', async () => {
    const { ports, store } = await setup({
      issue: { fields: { customfield_10101: 'Acme' }, assigneeAccountId: 'acc-1' },
    });
    const out = await runAutomationCheck({ issueKey: ' clsd-12 ' }, ports);
    expect(out).toMatchObject({ overall: 'ready', flagCount: 0, flaggedChecks: '' });
    expect(ports.getIssue).toHaveBeenCalledWith('CLSD-12', [], 'app');
    expect((await store.getResult('10012'))?.trigger).toBe('auto');
    expect(ports.setIssueProperty).toHaveBeenCalledWith(
      '10012',
      READINESS_PROPERTY,
      expect.objectContaining({ state: 'ready', flags: 0 }),
      'app',
    );
    expect(ports.addInternalComment).not.toHaveBeenCalled();
  });

  it('never puts reasons or evidence in its outputs', async () => {
    const { ports } = await setup();
    const out = await runAutomationCheck({ issueKey: 'CLSD-12' }, ports);
    expect(JSON.stringify(out)).not.toMatch(/Fill it in|Assign it|reason/i);
  });

  it('reports a request type with no definition without failing the rule', async () => {
    const { ports } = await fakePorts({ requestTypeId: '99' });
    const out = await runAutomationCheck({ issueKey: 'CLSD-12' }, ports);
    expect(out).toEqual({ issueKey: 'CLSD-12', overall: 'no-definition', flagCount: 0, flaggedChecks: '', disclaimer: DISCLAIMER });
  });

  it.each([undefined, '', 'not a key', 42])('stops the rule when the issue key is %s', async (issueKey) => {
    const { ports } = await setup();
    const out = await runAutomationCheck({ issueKey }, ports);
    expect(out).toEqual({ errors: [{ message: expect.stringContaining('{{issue.key}}') }] });
    expect(ports.getIssue).not.toHaveBeenCalled();
  });

  it('refuses issues outside the configured project', async () => {
    const { ports } = await setup();
    const out = await runAutomationCheck({ issueKey: 'HR-3' }, ports);
    expect(out).toEqual({ errors: [{ message: 'HR-3 is not in CLSD, the project Scrutineer checks.' }] });
    expect(ports.getIssue).not.toHaveBeenCalled();
  });

  it('stops the rule when Scrutineer is not set up', async () => {
    const { ports } = await fakePorts({ settings: null });
    const out = await runAutomationCheck({ issueKey: 'CLSD-12' }, ports);
    expect(out).toEqual({ errors: [{ message: expect.stringContaining('not set up') }] });
  });

  it('stops the rule when the issue does not exist', async () => {
    const { ports } = await setup();
    ports.getIssue.mockRejectedValueOnce(new AppError('NOT_FOUND', 'gone'));
    const out = await runAutomationCheck({ issueKey: 'CLSD-404' }, ports);
    expect(out).toEqual({ errors: [{ message: 'Jira could not find CLSD-404.' }] });
  });

  it('stops the rule when the issue is not a service request', async () => {
    const { ports } = await setup({ requestTypeId: null });
    const out = await runAutomationCheck({ issueKey: 'CLSD-12' }, ports);
    expect(out).toEqual({ errors: [{ message: expect.stringContaining('not a service request') }] });
  });

  it('turns an unexpected failure into a plain message', async () => {
    const { ports } = await setup();
    ports.getIssue.mockRejectedValueOnce(new AppError('UPSTREAM', 'down'));
    const out = await runAutomationCheck({ issueKey: 'CLSD-12' }, ports);
    expect(out).toEqual({ errors: [{ message: expect.stringContaining('could not run the check') }] });
  });
});
