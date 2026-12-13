/** "Still needed from you" on the customer portal (FR-025). */
import { DISCLAIMER } from '../../../src/contracts/disclaimer';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@forge/kvs', () => ({ kvs: {} }));
vi.mock('@forge/api', () => ({ default: {}, route: () => '' }));

import type { CheckConfig, DefinitionOfReady } from '../../../src/engine/types';
import { stillNeeded } from '../../../src/portal/stillNeeded';
import { runCheck } from '../../../src/service/runCheck';
import { fakePorts, type FakeOptions } from '../service/fakePorts';

/** What a viewer gets when there is nothing to show: still with the disclaimer (FR-086). */
const NOTHING = { checked: false, items: [], disclaimer: DISCLAIMER };

const counterparty: CheckConfig = {
  id: 'counterparty',
  type: 'requiredField',
  title: 'Counterparty filled in',
  owedBy: 'Requester',
  fixHint: 'Fill in the counterparty name.',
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
const deadline: CheckConfig = {
  id: 'deadline',
  type: 'deadline',
  title: 'Deadline set',
  owedBy: 'Requester',
  fixHint: 'Set a due date.',
  enabled: true,
  params: {},
};
const definition: DefinitionOfReady = {
  requestTypeId: '25',
  name: 'Vendor contract',
  version: 1,
  checks: [counterparty, reviewer, deadline],
  updatedAt: '2026-12-08T09:00:00+08:00',
  updatedBy: 'admin',
};

const context = { extension: { request: { key: 'CLSD-12' } } };

/** Ports with one saved check of CLSD-12 (counterparty and deadline missing, no reviewer). */
async function checked(options: FakeOptions = {}) {
  const setup = await fakePorts({ definition, ...options });
  await runCheck({ issueId: '10012', trigger: 'manual', as: 'user', persist: true }, setup.ports);
  return setup;
}

describe('stillNeeded', () => {
  it("lists only the requester's open flags, with the legal team's title and fix", async () => {
    const { ports } = await checked();
    const out = await stillNeeded(context, ports);
    expect(out).toEqual({
      checked: true,
      checkedAt: '2026-12-10T02:00:00.000Z',
      items: [
        { title: 'Counterparty filled in', fix: 'Fill in the counterparty name.' },
        { title: 'Deadline set', fix: 'Set a due date.' },
      ],
      disclaimer: DISCLAIMER,
    });
    expect(ports.getPortalRequest).toHaveBeenCalledWith('CLSD-12', 'user');
  });

  it('never shows reasons, evidence or other owners', async () => {
    const { ports } = await checked();
    const json = JSON.stringify(await stillNeeded(context, ports));
    expect(json).not.toMatch(/Reviewer|Preparer|Assign it|reason|evidence|empty/i);
  });

  it('leaves out a flag the legal team overrode', async () => {
    const { ports, store } = await checked({ times: ['2026-12-10T02:00:00.000Z', '2026-12-10T04:00:00.000Z'] });
    await store.putOverride({
      issueId: '10012',
      checkId: 'counterparty',
      active: true,
      note: 'Known party',
      by: 'acc-agent',
      at: '2026-12-10T03:00:00.000Z',
      log: [],
    });
    await runCheck({ issueId: '10012', trigger: 'manual', as: 'user', persist: true }, ports);
    const out = await stillNeeded(context, ports);
    expect(out.items.map((i) => i.title)).toEqual(['Deadline set']);
  });

  it('shows an empty list when nothing is owed by the requester', async () => {
    const { ports } = await checked({
      issue: { fields: { customfield_10101: 'Acme', duedate: '2026-12-20' } },
    });
    const out = await stillNeeded(context, ports);
    expect(out.checked).toBe(true);
    expect(out.items).toEqual([]);
  });

  it('gives nothing to a viewer who cannot see the request', async () => {
    const { ports } = await checked({ portalRequest: null });
    expect(await stillNeeded(context, ports)).toEqual(NOTHING);
  });

  it("gives nothing for another service desk's request", async () => {
    const { ports } = await checked({ portalRequest: { issueId: '10012', serviceDeskId: '99' } });
    expect(await stillNeeded(context, ports)).toEqual(NOTHING);
  });

  it('gives nothing before the first check, before setup, or without a request key', async () => {
    const { ports } = await fakePorts({ definition });
    expect(await stillNeeded(context, ports)).toEqual(NOTHING);
    const { ports: unset } = await fakePorts({ settings: null });
    expect(await stillNeeded(context, unset)).toEqual(NOTHING);
    expect(await stillNeeded({ extension: {} }, ports)).toEqual(NOTHING);
    expect(await stillNeeded({ extension: { request: { key: 'not a key' } } }, ports)).toEqual(NOTHING);
    expect(ports.getPortalRequest).not.toHaveBeenCalledWith('not a key', 'user');
  });
});
