/**
 * Forge KVS store with the typed keys from data-model.md (research R2).
 * Keys use issue IDs, never issue keys, because keys change when issues move.
 */
import { kvs } from '@forge/kvs';
import type { DefinitionOfReady, Override, ReadinessResult, Settings } from '../engine/types';
import type { InsightBucket } from '../service/insights';

/** The subset of the KVS client the store needs, so tests can pass an in-memory fake. */
export interface KeyValueStore {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
  delete(key: string): Promise<void>;
}

const NUMERIC_ID = /^\d+$/;
const CHECK_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;

function requireNumericId(kind: string, id: string): string {
  if (!NUMERIC_ID.test(id)) throw new Error(`${kind} must be a numeric ID, got "${id}"`);
  return id;
}

export const keys = {
  settings: 'settings',
  defsIndex: 'defs:index',
  definition: (requestTypeId: string) => `def:${requireNumericId('requestTypeId', requestTypeId)}`,
  result: (issueId: string) => `result:${requireNumericId('issueId', issueId)}`,
  history: (issueId: string) => `history:${requireNumericId('issueId', issueId)}`,
  override: (issueId: string, checkId: string) => {
    if (!CHECK_ID.test(checkId))
      throw new Error(`checkId must be a lower-case slug, got "${checkId}"`);
    return `override:${requireNumericId('issueId', issueId)}:${checkId}`;
  },
  /** One of 31 rotating daily buckets (US7, stretch). */
  insights: (slot: number) => {
    if (!Number.isInteger(slot) || slot < 0 || slot > 30) throw new Error(`bad insights slot ${slot}`);
    return `insights:${slot}`;
  },
} as const;

export function createStore(kv: KeyValueStore = kvs) {
  return {
    getSettings: () => kv.get<Settings>(keys.settings),
    saveSettings: (settings: Settings) => kv.set(keys.settings, settings),

    getDefinition: (requestTypeId: string) =>
      kv.get<DefinitionOfReady>(keys.definition(requestTypeId)),
    /** Saves the definition and adds its request type to `defs:index`. */
    async saveDefinition(definition: DefinitionOfReady): Promise<void> {
      await kv.set(keys.definition(definition.requestTypeId), definition);
      const index = (await kv.get<string[]>(keys.defsIndex)) ?? [];
      if (!index.includes(definition.requestTypeId)) {
        await kv.set(keys.defsIndex, [...index, definition.requestTypeId]);
      }
    },
    /** Deletes the definition and removes its request type from `defs:index`. */
    async deleteDefinition(requestTypeId: string): Promise<void> {
      await kv.delete(keys.definition(requestTypeId));
      const index = (await kv.get<string[]>(keys.defsIndex)) ?? [];
      if (index.includes(requestTypeId)) {
        await kv.set(
          keys.defsIndex,
          index.filter((id) => id !== requestTypeId),
        );
      }
    },
    listDefinitionIds: async () => (await kv.get<string[]>(keys.defsIndex)) ?? [],

    getResult: (issueId: string) => kv.get<ReadinessResult>(keys.result(issueId)),
    putResult: (result: ReadinessResult) => kv.set(keys.result(result.issueId), result),

    getHistory: async (issueId: string) =>
      (await kv.get<ReadinessResult[]>(keys.history(issueId))) ?? [],
    putHistory: (issueId: string, history: ReadinessResult[]) =>
      kv.set(keys.history(issueId), history),

    getOverride: (issueId: string, checkId: string) =>
      kv.get<Override>(keys.override(issueId, checkId)),
    putOverride: (override: Override) =>
      kv.set(keys.override(override.issueId, override.checkId), override),
    /** Overrides stored for the given checks of an issue (active and removed). */
    async listOverrides(issueId: string, checkIds: string[]): Promise<Override[]> {
      const found = await Promise.all(
        checkIds.map((checkId) => kv.get<Override>(keys.override(issueId, checkId))),
      );
      return found.filter((o): o is Override => o !== undefined);
    },

    getInsightBucket: (slot: number) => kv.get<InsightBucket>(keys.insights(slot)),
    putInsightBucket: (slot: number, bucket: InsightBucket) => kv.set(keys.insights(slot), bucket),
  };
}

export type Store = ReturnType<typeof createStore>;
