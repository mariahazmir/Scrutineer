/**
 * The check engine entry point (contracts/engine.md). Pure and deterministic: no I/O, no clock,
 * no randomness. Every caller goes through the service layer's runCheck, which calls this.
 */
import { checkRegistry } from './checks';
import type {
  CheckConfig,
  CheckContext,
  CheckEvaluation,
  CheckFn,
  CheckOutcome,
  CheckRegistry,
  EvaluateInput,
  EvaluateOutput,
  Overall,
  Override,
} from './types';
import { EVIDENCE_MAX, REASON_MAX } from './types';

const NOT_AVAILABLE_REASON =
  'Not checked: this check is not available in this version of Scrutineer.';
const MISSING_REASON = 'No reason was given for this result.';
const REDACTED_FALLBACK = 'This result refers to another request in this project.';

export function evaluate(
  input: EvaluateInput,
  registry: CheckRegistry = checkRegistry,
): EvaluateOutput {
  const { snapshot, definition, settings, overrides } = input;

  const base = {
    issueId: snapshot.issueId,
    issueKey: snapshot.issueKey,
    privacyMode: settings.privacyMode,
    definitionVersion: definition?.version ?? null,
    dataRead: [...snapshot.dataRead],
  };

  if (snapshot.requestTypeId === null) {
    return { ...base, overall: 'not-a-request', flagCount: 0, outcomes: [] };
  }
  if (definition === null) {
    return { ...base, overall: 'no-definition', flagCount: 0, outcomes: [] };
  }

  const ctx: CheckContext = { snapshot, settings, definitionUpdatedAt: definition.updatedAt };
  const active = activeOverrides(overrides, snapshot.issueId);
  const outcomes = definition.checks
    .filter((check) => check.enabled)
    .map((check) =>
      applyOverride(toOutcome(check, runOne(check, ctx, registry)), active.get(check.id)),
    );

  const flagCount = outcomes.filter((o) => o.outcome === 'flag' && !o.info).length;
  const overall: Overall = flagCount > 0 ? 'attention' : 'ready';

  return { ...base, overall, flagCount, outcomes };
}

/**
 * Active overrides for this issue, by check id. Overrides for checks that are no longer in the
 * definition simply never get looked up, so they stay as history (data-model.md Override).
 */
function activeOverrides(overrides: readonly Override[], issueId: string): Map<string, Override> {
  const byCheck = new Map<string, Override>();
  for (const override of overrides) {
    if (override.active && override.issueId === issueId) byCheck.set(override.checkId, override);
  }
  return byCheck;
}

/**
 * "How an override applies" (data-model.md): only a raw flag becomes overridden. A pass or N/A
 * ignores the override for this run, but the override stays stored (US2 scenario 3).
 */
function applyOverride(outcome: CheckOutcome, override: Override | undefined): CheckOutcome {
  if (!override || outcome.outcome !== 'flag') return outcome;
  return {
    ...outcome,
    outcome: 'overridden',
    // owedBy stays so the panel still says who owed it; the fix hint no longer applies.
    fixHint: null,
    override: { by: override.by, at: override.at, note: override.note },
  };
}

function runOne(check: CheckConfig, ctx: CheckContext, registry: CheckRegistry): CheckEvaluation {
  // The registry is keyed by type, so the lookup and the config always agree on `T`.
  const fn = registry[check.type] as CheckFn | undefined;
  if (!fn) return { outcome: 'na', reason: NOT_AVAILABLE_REASON };
  try {
    return fn(check, ctx);
  } catch (error) {
    const detail = error instanceof Error && error.message ? ` ${error.message}` : '';
    return { outcome: 'flag', reason: `Could not verify: the check failed to run.${detail}` };
  }
}

function toOutcome(check: CheckConfig, result: CheckEvaluation): CheckOutcome {
  const info = result.info === true;
  // Info outcomes (routingHint) are never flags, whatever the check returned (FR-020).
  const outcome = info && result.outcome === 'flag' ? 'pass' : result.outcome;
  const isFlag = outcome === 'flag';
  const reason = limit(result.reason.trim() === '' ? MISSING_REASON : result.reason, REASON_MAX);

  const out: CheckOutcome = {
    checkId: check.id,
    type: check.type,
    title: check.title,
    outcome,
    reason,
    owedBy: isFlag ? (check.owedBy ?? null) : null,
    fixHint: isFlag ? check.fixHint : null,
    info,
  };
  if (result.evidence !== undefined) out.evidence = limit(result.evidence, EVIDENCE_MAX);
  if (result.refs && result.refs.length > 0) {
    // A result that names other requests always carries a version without them (FR-083).
    out.refs = result.refs.map((ref) => ({ ...ref }));
    const redacted = result.redacted ?? { reason: REDACTED_FALLBACK };
    out.redacted = { reason: limit(redacted.reason, REASON_MAX) };
    if (redacted.evidence !== undefined) out.redacted.evidence = limit(redacted.evidence, EVIDENCE_MAX);
  }
  return out;
}

/**
 * The one place lengths are enforced for every check type (FR-084): text over `max` is cut at
 * the last space that fits, or mid-word if there is none, and ends with "…".
 */
function limit(text: string, max: number): string {
  if (text.length <= max) return text;
  const room = text.slice(0, max - 1);
  const space = room.lastIndexOf(' ');
  const cut = space > max / 2 ? room.slice(0, space) : room;
  return `${cut.replace(/[\s,;:.]+$/, '')}…`;
}
