import { describe, expect, it, vi } from 'vitest';

vi.mock('@forge/kvs', () => ({ kvs: {} }));
vi.mock('@forge/api', () => ({ default: {}, route: () => '' }));

import { createStore } from '../../../src/adapters/store';
import { resolvePresetFields, getPreset } from '../../../src/engine/presets';
import type { DefinitionOfReady, Settings } from '../../../src/engine/types';
import { AppError } from '../../../src/errors';
import {
  ADMIN_MESSAGES,
  ADMIN_PERMISSION,
  applyPreset,
  deleteDefinition,
  getAdminState,
  getDefinition,
  isTimeZone,
  listPresets,
  saveDefinition,
  saveSettings,
  type AdminPorts,
} from '../../../src/service/admin';
import { fieldMap, requestTypeMap } from '../engine/fixtures';
import { memoryKv, SETTINGS } from './fakePorts';

const NOW = '2026-12-13T02:00:00.000Z';

async function adminPorts(opts: { isAdmin?: boolean; settings?: Settings | null } = {}) {
  const store = createStore(memoryKv());
  if (opts.settings !== null) await store.saveSettings(opts.settings ?? SETTINGS);
  const ports = {
    store,
    hasGlobalPermission: vi.fn(async () => opts.isAdmin ?? true),
    listServiceDesks: vi.fn(async () => [
      { id: '10', projectKey: 'CLSD', projectName: 'Contract legal' },
      { id: '11', projectKey: 'IT', projectName: 'IT help' },
    ]),
    listProjectStatuses: vi.fn(async (key: string) =>
      key === 'CLSD'
        ? [
            { id: '1', name: 'Open' },
            { id: '10050', name: 'In Review By Legal' },
          ]
        : [{ id: '2', name: 'Triage' }],
    ),
    listRequestTypes: vi.fn(async () => [
      { id: '25', name: 'Request a contract review' },
      { id: '26', name: 'NDA' },
    ]),
    listFields: vi.fn(async () => [{ id: 'customfield_1', name: 'Counterparty', type: 'string' }]),
    now: vi.fn(() => new Date(NOW)),
  } satisfies AdminPorts;
  return { ports, store };
}

async function expectAppError(promise: Promise<unknown>, code: string) {
  const error = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(AppError);
  expect((error as AppError).code).toBe(code);
  return error as AppError;
}

const draft = (extra: Partial<DefinitionOfReady> = {}) => ({
  requestTypeId: '25',
  name: ' Vendor contract ',
  version: 99,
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
  updatedAt: 'ignored',
  updatedBy: 'ignored',
  ...extra,
});

describe('ADMINISTER on every call', () => {
  it.each([
    ['getAdminState', (p: AdminPorts) => getAdminState(p)],
    ['saveSettings', (p: AdminPorts) => saveSettings({ projectKey: 'CLSD' }, 'a', p)],
    ['getDefinition', (p: AdminPorts) => getDefinition({ requestTypeId: '25' }, p)],
    ['saveDefinition', (p: AdminPorts) => saveDefinition({ definition: draft() }, 'a', p)],
    ['deleteDefinition', (p: AdminPorts) => deleteDefinition({ requestTypeId: '25' }, p)],
    ['listPresets', (p: AdminPorts) => listPresets(p)],
    [
      'applyPreset',
      (p: AdminPorts) => applyPreset({ presetId: 'nda', requestTypeId: '25', fieldMap }, 'a', p),
    ],
  ])('%s refuses non-admins', async (_name, call) => {
    const { ports, store } = await adminPorts({ isAdmin: false });
    await store.saveDefinition({ ...(draft() as DefinitionOfReady), version: 1 });
    const error = await expectAppError(call(ports), 'FORBIDDEN');
    expect(error.message).toBe(ADMIN_MESSAGES.notAdmin);
    expect(ports.hasGlobalPermission).toHaveBeenCalledWith(ADMIN_PERMISSION);
    expect(await store.getDefinition('25')).toMatchObject({ version: 1 });
  });
});

describe('getAdminState', () => {
  it('lists projects only until settings exist', async () => {
    const { ports } = await adminPorts({ settings: null });
    expect(await getAdminState(ports)).toEqual({
      settings: null,
      projects: [
        { key: 'CLSD', name: 'Contract legal' },
        { key: 'IT', name: 'IT help' },
      ],
      requestTypes: [],
      statuses: [],
    });
  });

  it('shows request types with definition version and check counts', async () => {
    const { ports, store } = await adminPorts();
    await store.saveDefinition({ ...(draft() as DefinitionOfReady), version: 3 });
    const state = await getAdminState(ports);
    expect(state.requestTypes).toEqual([
      {
        id: '25',
        name: 'Request a contract review',
        definition: { version: 3, checkCount: 1, enabledCount: 1 },
      },
      { id: '26', name: 'NDA', definition: null },
    ]);
    expect(state.statuses).toHaveLength(2);
    expect(ports.listRequestTypes).toHaveBeenCalledWith('10');
  });
});

describe('saveSettings', () => {
  it('saves a first configuration with defaults and the resolved service desk', async () => {
    const { ports } = await adminPorts({ settings: null });
    const { settings } = await saveSettings(
      { projectKey: 'CLSD', readyStatusId: '10050', timeZone: 'Asia/Shanghai' },
      'admin-1',
      ports,
    );
    expect(settings).toMatchObject({
      projectKey: 'CLSD',
      serviceDeskId: '10',
      readyStatusId: '10050',
      privacyMode: false,
      timeZone: 'Asia/Shanghai',
      updatedAt: NOW,
      updatedBy: 'admin-1',
    });
    expect(settings.placeholderPatterns.length).toBeGreaterThan(0);
  });

  it('merges a partial update', async () => {
    const { ports } = await adminPorts();
    const { settings } = await saveSettings({ privacyMode: true }, 'admin-1', ports);
    expect(settings).toEqual({
      ...SETTINGS,
      privacyMode: true,
      updatedAt: NOW,
      updatedBy: 'admin-1',
    });
  });

  it('refuses a status outside the project workflow', async () => {
    const { ports, store } = await adminPorts();
    const error = await expectAppError(
      saveSettings({ readyStatusId: '999' }, 'a', ports),
      'VALIDATION',
    );
    expect(error.details?.[0]?.field).toBe('readyStatusId');
    expect(await store.getSettings()).toEqual(SETTINGS);
  });

  it('clears the ready status when the project changes without one', async () => {
    const { ports } = await adminPorts();
    const { settings } = await saveSettings({ projectKey: 'IT' }, 'a', ports);
    expect(settings).toMatchObject({ projectKey: 'IT', serviceDeskId: '11', readyStatusId: '' });
  });

  it.each([
    ['an unknown project', { projectKey: 'NOPE' }, 'projectKey'],
    ['no project', { projectKey: '' }, 'projectKey'],
    ['an unknown time zone', { timeZone: 'Mars/Olympus' }, 'timeZone'],
    ['a broken pattern', { placeholderPatterns: ['('] }, 'placeholderPatterns.0'],
  ])('refuses %s', async (_label, payload, field) => {
    const { ports } = await adminPorts();
    const error = await expectAppError(saveSettings(payload, 'a', ports), 'VALIDATION');
    expect(error.details?.map((d) => d.field)).toEqual([field]);
  });
});

describe('isTimeZone', () => {
  it('knows IANA zones', () => {
    expect(isTimeZone('Asia/Shanghai')).toBe(true);
    expect(isTimeZone('UTC')).toBe(true);
    expect(isTimeZone('Not/AZone')).toBe(false);
  });
});

describe('getDefinition', () => {
  it('returns the definition and the field list', async () => {
    const { ports } = await adminPorts();
    expect(await getDefinition({ requestTypeId: '25' }, ports)).toEqual({
      definition: null,
      fields: [{ id: 'customfield_1', name: 'Counterparty', type: 'string' }],
    });
  });

  it('refuses a bad request type ID', async () => {
    const { ports } = await adminPorts();
    await expectAppError(getDefinition({ requestTypeId: '../x' }, ports), 'VALIDATION');
  });
});

describe('saveDefinition', () => {
  it('starts at version 1, trims the name and sets server fields', async () => {
    const { ports, store } = await adminPorts();
    const { definition } = await saveDefinition({ definition: draft() }, 'admin-1', ports);
    expect(definition).toMatchObject({
      requestTypeId: '25',
      name: 'Vendor contract',
      version: 1,
      updatedAt: NOW,
      updatedBy: 'admin-1',
    });
    expect(await store.listDefinitionIds()).toEqual(['25']);
  });

  it('increments the version on every save', async () => {
    const { ports } = await adminPorts();
    await saveDefinition({ definition: draft() }, 'a', ports);
    const { definition } = await saveDefinition({ definition: draft() }, 'a', ports);
    expect(definition.version).toBe(2);
  });

  it('V8: refuses a required attachment with no keyword, with the field', async () => {
    const { ports, store } = await adminPorts();
    const bad = draft({
      checks: [
        {
          id: 'signed-quote',
          type: 'requiredAttachment',
          title: 'Quote attached',
          owedBy: 'Requester',
          fixHint: 'Attach it.',
          enabled: true,
          params: { keywords: [] },
        },
      ],
    });
    const error = await expectAppError(
      saveDefinition({ definition: bad }, 'a', ports),
      'VALIDATION',
    );
    expect(error.details).toEqual([
      { checkId: 'signed-quote', field: 'params.keywords', message: expect.any(String) },
    ]);
    expect(await store.getDefinition('25')).toBeUndefined();
  });

  it('refuses a request type outside the service desk', async () => {
    const { ports } = await adminPorts();
    const error = await expectAppError(
      saveDefinition({ definition: draft({ requestTypeId: '777' }) }, 'a', ports),
      'VALIDATION',
    );
    expect(error.details?.[0]?.field).toBe('requestTypeId');
  });

  it('needs settings', async () => {
    const { ports } = await adminPorts({ settings: null });
    await expectAppError(saveDefinition({ definition: draft() }, 'a', ports), 'NOT_CONFIGURED');
  });

  it('drops an unknown presetId', async () => {
    const { ports } = await adminPorts();
    const { definition } = await saveDefinition(
      { definition: { ...draft(), presetId: 'lease' } },
      'a',
      ports,
    );
    expect(definition.presetId).toBeUndefined();
  });
});

describe('deleteDefinition', () => {
  it('removes it and its index entry', async () => {
    const { ports, store } = await adminPorts();
    await saveDefinition({ definition: draft() }, 'a', ports);
    expect(await deleteDefinition({ requestTypeId: '25' }, ports)).toEqual({});
    expect(await store.getDefinition('25')).toBeUndefined();
    expect(await store.listDefinitionIds()).toEqual([]);
  });
});

describe('listPresets', () => {
  it('lists the four presets with their placeholders', async () => {
    const { ports } = await adminPorts();
    const { presets } = await listPresets(ports);
    expect(presets.map((p) => p.id)).toEqual(['nda', 'vendor', 'employment', 'policy']);
    const vendor = presets.find((p) => p.id === 'vendor');
    expect(vendor?.placeholders).toEqual([
      { name: '$contractValue', required: true },
      { name: '$counterparty', required: true },
      { name: '$reviewer', required: false },
    ]);
  });
});

describe('applyPreset', () => {
  it('saves the preset under the request type name', async () => {
    const { ports, store } = await adminPorts();
    const { definition } = await applyPreset(
      { presetId: 'vendor', requestTypeId: '25', fieldMap },
      'admin-1',
      ports,
    );
    const expected = resolvePresetFields(getPreset('vendor')!, fieldMap, requestTypeMap).checks;
    expect(definition).toMatchObject({
      name: 'Request a contract review',
      version: 1,
      presetId: 'vendor',
      checks: expected,
    });
    expect(await store.getDefinition('25')).toEqual(definition);
  });

  it('replaces an existing definition with the next version', async () => {
    const { ports } = await adminPorts();
    await saveDefinition({ definition: draft() }, 'a', ports);
    const { definition } = await applyPreset(
      { presetId: 'nda', requestTypeId: '25', fieldMap },
      'a',
      ports,
    );
    expect(definition.version).toBe(2);
  });

  it("fills in the site's NDA request type for the earlier-NDA check (FR-089)", async () => {
    const { ports } = await adminPorts();
    const { definition } = await applyPreset({ presetId: 'vendor', requestTypeId: '25', fieldMap }, 'a', ports);
    expect(definition.checks.find((c) => c.id === 'earlier-nda')?.params).toMatchObject({
      requestTypeId: '26',
      requestTypeName: 'NDA',
    });
  });

  it('prefers the request type that uses the NDA preset, whatever its name', async () => {
    const { ports, store } = await adminPorts();
    ports.listRequestTypes.mockResolvedValue([
      { id: '25', name: 'Request a contract review' },
      { id: '26', name: 'NDA (old)' },
      { id: '27', name: 'Confidentiality agreement' },
    ]);
    await applyPreset({ presetId: 'nda', requestTypeId: '27', fieldMap }, 'a', ports);
    const { definition } = await applyPreset({ presetId: 'vendor', requestTypeId: '25', fieldMap }, 'a', ports);
    expect(definition.checks.find((c) => c.id === 'earlier-nda')?.params).toMatchObject({
      requestTypeId: '27',
      requestTypeName: 'Confidentiality agreement',
    });
    expect(await store.getDefinition('27')).toMatchObject({ presetId: 'nda' });
  });

  it('leaves the earlier-NDA check out when no request type looks like an NDA', async () => {
    const { ports } = await adminPorts();
    ports.listRequestTypes.mockResolvedValue([{ id: '25', name: 'Request a contract review' }]);
    const { definition } = await applyPreset({ presetId: 'vendor', requestTypeId: '25', fieldMap }, 'a', ports);
    expect(definition.checks.map((c) => c.id)).not.toContain('earlier-nda');
  });

  it('refuses unmapped placeholders', async () => {
    const { ports } = await adminPorts();
    const error = await expectAppError(
      applyPreset({ presetId: 'vendor', requestTypeId: '25', fieldMap: {} }, 'a', ports),
      'VALIDATION',
    );
    expect(error.details?.map((d) => d.field).sort()).toEqual([
      'fieldMap.$contractValue',
      'fieldMap.$counterparty',
    ]);
  });
});
