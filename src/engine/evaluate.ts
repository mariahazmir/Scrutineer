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
} from './types';

const NOT_AVAILABLE_REASON =
  'Not checked: this check is not available in this version of Scrutineer.';
const MISSING_REASON = 'No reason was given for this result.';

export function evaluate(
  input: EvaluateInput,
  registry: CheckRegistry = checkRegistry,
): EvaluateOutput {
  const { snapshot, definition, settings } = input;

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

  const ctx: CheckContext = { snapshot, settings };
  const outcomes = definition.checks
    .filter((check) => check.enabled)
    .map((check) => toOutcome(check, runOne(check, ctx, registry)));

  const flagCount = outcomes.filter((o) => o.outcome === 'flag' && !o.info).length;
  const overall: Overall = flagCount > 0 ? 'attention' : 'ready';

  return { ...base, overall, flagCount, outcomes };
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
  const reason = result.reason.trim() === '' ? MISSING_REASON : result.reason;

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
  if (result.evidence !== undefined) out.evidence = result.evidence;
  return out;
}
