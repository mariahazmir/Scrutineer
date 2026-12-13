/**
 * THE shared entry point (plan.md Key Design Decision 1): snapshot → evaluate → persist?
 * Panel and trigger persist; Rovo and MCP do not (research R6).
 */
import type { As } from '../adapters/jira';
import { evaluate } from '../engine/evaluate';
import type { ReadinessResult, ReadinessSummary, Settings, Trigger } from '../engine/types';
import { HISTORY_MAX } from '../engine/types';
import { AppError } from '../errors';
import { ENGINE_VERSION } from '../version';
import { defaultPorts, type Ports } from './ports';
import { recordRun } from './insights';
import { withoutOtherRequests } from './redact';
import { buildSnapshot } from './snapshot';

export const READINESS_PROPERTY = 'scrutineer.readiness';

/**
 * The JQL date format for `checkedAt`. Tested on the dev site: Jira's `date` index takes
 * `2026-12-07T10:46:27+00:00` but silently skips milliseconds or a `Z`, so the property would
 * never match `scrutineerCheckedAt >= -1d`. The stored result keeps its full runAt.
 */
export function jqlDateTime(iso: string): string {
  return new Date(iso).toISOString().replace(/\.\d{3}Z$/, '+00:00');
}

export const NOT_CONFIGURED_MESSAGE =
  'Scrutineer is not set up yet. Ask a Jira administrator to configure it.';

export interface RunCheckArgs {
  issueId: string;
  trigger: Trigger;
  /** accountId of the person who ran it (manual and agent runs). */
  runBy?: string;
  as: As;
  persist: boolean;
}

export interface RunCheckOutcome {
  result: ReadinessResult;
  /** False when persist was off, or a newer run was already stored. */
  saved: boolean;
}

export async function runCheck(
  args: RunCheckArgs,
  ports: Ports = defaultPorts(),
): Promise<RunCheckOutcome> {
  const t0 = performance.now();
  const settings = await ports.store.getSettings();
  if (!settings) throw new AppError('NOT_CONFIGURED', NOT_CONFIGURED_MESSAGE);

  // runAt is when the run *started*; it decides which overlapping run wins.
  const started = ports.now();
  const { snapshot, definition } = await buildSnapshot(
    args.issueId,
    settings,
    args.as,
    ports,
    started,
  );
  const t1 = performance.now();
  const overrides = definition
    ? await ports.store.listOverrides(
        snapshot.issueId,
        definition.checks.map((c) => c.id),
      )
    : [];

  const t2 = performance.now();
  const evaluated = evaluate({ snapshot, definition, settings: engineSettings(settings), overrides });
  // Runs made as the app never save, post or return other requests' details (FR-082).
  const output = args.as === 'app' ? withoutOtherRequests(evaluated) : evaluated;
  const result: ReadinessResult = {
    ...output,
    runAt: started.toISOString(),
    trigger: args.trigger,
    ...(args.runBy ? { runBy: args.runBy } : {}),
    engineVersion: ENGINE_VERSION,
  };

  const t3 = performance.now();
  if (!args.persist) {
    logTiming(result, { snapshot: t1 - t0, overrides: t2 - t1, engine: t3 - t2, total: t3 - t0 });
    return { result, saved: false };
  }
  // "Ready at first check" (insights): no earlier saved run reached a ready-or-attention result.
  const earlier = await ports.store.getHistory(result.issueId);
  const firstRun = !earlier.some((r) => r.overall === 'ready' || r.overall === 'attention');
  const saved = await persistResult(result, ports);
  // Every saved run counts towards insights, even one an overlapping newer run outranks.
  await recordRun(ports.store, snapshot.today, snapshot.requestTypeId, result, firstRun);
  const t4 = performance.now();
  logTiming(result, {
    snapshot: t1 - t0,
    overrides: t2 - t1,
    engine: t3 - t2,
    save: t4 - t3,
    total: t4 - t0,
  });
  return { result, saved };
}

/**
 * One log line per run with how long each step took, in milliseconds (SC-001: under 5 s with
 * 5 attachments). Only the issue ID and counts: no fields, names or document text.
 */
function logTiming(result: ReadinessResult, ms: Record<string, number>) {
  const rounded = Object.fromEntries(Object.entries(ms).map(([k, v]) => [k, Math.round(v)]));
  const documents = result.dataRead.includes('documentText') ? 'read' : 'not read';
  console.log(
    `runCheck timing issue=${result.issueId} trigger=${result.trigger} documents=${documents} ` +
      Object.entries(rounded)
        .map(([k, v]) => `${k}=${v}ms`)
        .join(' '),
  );
}

function engineSettings(settings: Settings) {
  return { privacyMode: settings.privacyMode, placeholderPatterns: settings.placeholderPatterns };
}

const time = (iso: string) => Date.parse(iso);

/**
 * Save a run (data-model.md ReadinessResult.runAt and ResultHistory):
 * - `result:` is replaced only when the stored run started earlier, so an overlapping older
 *   run never overwrites a newer one.
 * - Every run goes into `history:`, newest first, at most HISTORY_MAX.
 * - The JQL summary property follows the stored (winning) result.
 */
export async function persistResult(result: ReadinessResult, ports: Ports): Promise<boolean> {
  const { store } = ports;
  const stored = await store.getResult(result.issueId);
  const wins = !stored || time(stored.runAt) < time(result.runAt);
  if (wins) await store.putResult(result);

  const history = [result, ...(await store.getHistory(result.issueId))]
    .sort((a, b) => time(b.runAt) - time(a.runAt))
    .slice(0, HISTORY_MAX);
  await store.putHistory(result.issueId, history);

  if (wins && result.overall !== 'not-a-request') {
    const summary: ReadinessSummary = {
      state: result.overall,
      flags: result.flagCount,
      checkedAt: jqlDateTime(result.runAt),
    };
    // As the app: preparers may lack edit permission, and the property is Scrutineer's own.
    await ports.setIssueProperty(result.issueId, READINESS_PROPERTY, summary, 'app');
  }
  return wins;
}
