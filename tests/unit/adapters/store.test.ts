import { describe, expect, it, vi } from 'vitest';

vi.mock('@forge/kvs', () => ({ kvs: {} }));

import { createStore, keys, type KeyValueStore } from '../../../src/adapters/store';
import type { DefinitionOfReady, Override } from '../../../src/engine/types';

function memoryKv(): KeyValueStore & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>();
  return {
    data,
    get: async <T>(key: string) => structuredClone(data.get(key)) as T | undefined,
    set: async <T>(key: string, value: T) => void data.set(key, structuredClone(value)),
    delete: async (key: string) => void data.delete(key),
  };
}

const definition = (requestTypeId: string): DefinitionOfReady => ({
  requestTypeId,
  name: 'Vendor',
  version: 1,
  checks: [],
  updatedAt: '2026-12-08T09:00:00+08:00',
  updatedBy: 'admin',
});

describe('keys', () => {
  it('builds the data-model.md keys', () => {
    expect(keys.settings).toBe('settings');
    expect(keys.defsIndex).toBe('defs:index');
    expect(keys.definition('25')).toBe('def:25');
    expect(keys.result('10001')).toBe('result:10001');
    expect(keys.history('10001')).toBe('history:10001');
    expect(keys.override('10001', 'signed-quote')).toBe('override:10001:signed-quote');
  });

  it('refuses issue keys where an issue ID is required (research R2)', () => {
    expect(() => keys.result('CLSD-4')).toThrow(/numeric ID/);
    expect(() => keys.history('CLSD-4')).toThrow(/numeric ID/);
    expect(() => keys.override('CLSD-4', 'x')).toThrow(/numeric ID/);
  });

  it('refuses check IDs that are not slugs', () => {
    expect(() => keys.override('10001', 'Signed Quote')).toThrow(/slug/);
    expect(() => keys.override('10001', '')).toThrow(/slug/);
  });
});

describe('createStore', () => {
  it('keeps defs:index in step with saved and deleted definitions', async () => {
    const kv = memoryKv();
    const store = createStore(kv);

    await store.saveDefinition(definition('25'));
    await store.saveDefinition(definition('26'));
    await store.saveDefinition({ ...definition('25'), version: 2 });
    expect(await store.listDefinitionIds()).toEqual(['25', '26']);
    expect((await store.getDefinition('25'))?.version).toBe(2);

    await store.deleteDefinition('25');
    expect(await store.listDefinitionIds()).toEqual(['26']);
    expect(await store.getDefinition('25')).toBeUndefined();
    expect(kv.data.has('def:25')).toBe(false);
  });

  it('returns empty lists when nothing is stored', async () => {
    const store = createStore(memoryKv());
    expect(await store.listDefinitionIds()).toEqual([]);
    expect(await store.getHistory('10001')).toEqual([]);
    expect(await store.getSettings()).toBeUndefined();
  });

  it('lists only the overrides that exist for the given checks', async () => {
    const store = createStore(memoryKv());
    const override: Override = {
      issueId: '10001',
      checkId: 'finance-approval',
      active: true,
      by: 'agent-1',
      at: '2026-12-08T10:00:00+08:00',
      note: 'CFO approved by phone',
      log: [
        {
          action: 'set',
          by: 'agent-1',
          at: '2026-12-08T10:00:00+08:00',
          note: 'CFO approved by phone',
        },
      ],
    };
    await store.putOverride(override);

    const found = await store.listOverrides('10001', ['signed-quote', 'finance-approval']);
    expect(found).toEqual([override]);
  });
});
