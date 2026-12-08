/**
 * Readiness insights (US7, FR-070, FR-071; stretch). Counts by request type and by check for
 * the last 30 days. Never by person: no account IDs, issue keys or reasons are stored here.
 *
 * Storage: 31 rotating daily buckets, `insights:{dayNumber % 31}`. A bucket from an older day is
 * reset before it is reused, so the store never holds more than 31 days and needs no clean-up.
 * Counts come from saved runs only (panel and automatic); Rovo runs are not saved (research R6).
 * Two runs saved at the same moment can lose one count (read, add, write): fine for trends.
 */
import type { ReadinessResult } from '../engine/types';
import type { Store } from '../adapters/store';

export const INSIGHT_DAYS = 30;
export const INSIGHT_SLOTS = 31;

export interface TypeCount {
  runs: number;
  /** Runs that needed attention (at least one flag). */
  flagged: number;
  /**
   * Requests checked for the first time, and how many of those were Ready at that first check:
   * the share legal ops wants to see rise as the intake form improves. Absent in buckets saved
   * before 9 Dec, so read with `?? 0`.
   */
  firstChecks?: number;
  readyFirstTime?: number;
}

export interface CheckCount {
  requestTypeId: string;
  checkId: string;
  title: string;
  /** Runs in which this check ran. */
  runs: number;
  /** Runs in which it flagged, including flags later overridden. */
  flags: number;
}

export interface InsightBucket {
  /** YYYY-MM-DD in the configured time zone. */
  day: string;
  types: Record<string, TypeCount>;
  /** Keyed `{requestTypeId}/{checkId}`: check IDs are unique only within a definition. */
  checks: Record<string, CheckCount>;
}

const DAY_MS = 86_400_000;

export function dayNumber(day: string): number {
  return Math.floor(Date.parse(`${day}T00:00:00Z`) / DAY_MS);
}

export function slotFor(day: string): number {
  return dayNumber(day) % INSIGHT_SLOTS;
}

/** Adds one saved run to its day's bucket (a pure function, so it is easy to test). */
export function addRun(
  bucket: InsightBucket | undefined,
  day: string,
  requestTypeId: string,
  result: Pick<ReadinessResult, 'overall' | 'outcomes'>,
  /** True when this is the request's first saved ready-or-attention result. */
  firstRun = false,
): InsightBucket {
  const next: InsightBucket =
    bucket && bucket.day === day ? structuredClone(bucket) : { day, types: {}, checks: {} };
  const type = (next.types[requestTypeId] ??= { runs: 0, flagged: 0 });
  type.runs += 1;
  if (result.overall === 'attention') type.flagged += 1;
  if (firstRun) {
    type.firstChecks = (type.firstChecks ?? 0) + 1;
    if (result.overall === 'ready') type.readyFirstTime = (type.readyFirstTime ?? 0) + 1;
  }

  for (const o of result.outcomes) {
    if (o.info) continue; // routing hints are information, never flags
    const key = `${requestTypeId}/${o.checkId}`;
    const check = (next.checks[key] ??= {
      requestTypeId,
      checkId: o.checkId,
      title: o.title,
      runs: 0,
      flags: 0,
    });
    check.title = o.title;
    check.runs += 1;
    if (o.outcome === 'flag' || o.outcome === 'overridden') check.flags += 1;
  }
  return next;
}

/** Records a saved run. Never throws: insights must not break a check. */
export async function recordRun(
  store: Store,
  day: string,
  requestTypeId: string | null,
  result: ReadinessResult,
  firstRun = false,
): Promise<void> {
  if (!requestTypeId || (result.overall !== 'ready' && result.overall !== 'attention')) return;
  try {
    const slot = slotFor(day);
    const bucket = await store.getInsightBucket(slot);
    await store.putInsightBucket(slot, addRun(bucket, day, requestTypeId, result, firstRun));
  } catch (error) {
    console.warn('Insights not updated', error instanceof Error ? error.name : 'unknown');
  }
}

export interface InsightTotals {
  types: Record<string, TypeCount>;
  checks: CheckCount[];
}

/** Sums the buckets whose day falls within the 30 days ending today. */
export function sumBuckets(buckets: readonly (InsightBucket | undefined)[], today: string): InsightTotals {
  const last = dayNumber(today);
  const first = last - INSIGHT_DAYS + 1;
  const inWindow = buckets
    .filter((b): b is InsightBucket => !!b && dayNumber(b.day) >= first && dayNumber(b.day) <= last)
    .sort((a, b) => a.day.localeCompare(b.day)); // oldest first, so the newest title wins

  const types: Record<string, TypeCount> = {};
  const checks = new Map<string, CheckCount>();
  for (const bucket of inWindow) {
    for (const [id, count] of Object.entries(bucket.types)) {
      const total = (types[id] ??= { runs: 0, flagged: 0, firstChecks: 0, readyFirstTime: 0 });
      total.runs += count.runs;
      total.flagged += count.flagged;
      total.firstChecks = (total.firstChecks ?? 0) + (count.firstChecks ?? 0);
      total.readyFirstTime = (total.readyFirstTime ?? 0) + (count.readyFirstTime ?? 0);
    }
    for (const [key, count] of Object.entries(bucket.checks)) {
      const total = checks.get(key);
      if (total) {
        total.runs += count.runs;
        total.flags += count.flags;
        total.title = count.title;
      } else checks.set(key, { ...count });
    }
  }
  return { types, checks: [...checks.values()] };
}

/** The first and last day of the window, for display. */
export function windowFor(today: string): { from: string; to: string } {
  const from = new Date((dayNumber(today) - INSIGHT_DAYS + 1) * DAY_MS).toISOString().slice(0, 10);
  return { from, to: today };
}
