/**
 * Other requests' details in results (FR-082, FR-083). The engine gives every outcome that names
 * another request a version without those details; this module swaps it in.
 */
import type { CheckOutcome } from '../engine/types';

/** One outcome with other requests said as "another request in this project". */
export function outcomeWithoutDetails(outcome: CheckOutcome): CheckOutcome {
  const { redacted } = outcome;
  if (!redacted) return outcome;
  const out: CheckOutcome = { ...outcome, reason: redacted.reason };
  delete out.refs;
  delete out.redacted;
  delete out.evidence;
  if (redacted.evidence !== undefined) out.evidence = redacted.evidence;
  return out;
}

/**
 * A result with no other request's key, counterparty or summary in it. Used for runs made as the
 * app (the automatic check, the Automation step and the agent's fallback), which may read requests
 * the people who see the result cannot (FR-082). Outcomes themselves are unchanged.
 */
export function withoutOtherRequests<T extends { outcomes: CheckOutcome[] }>(result: T): T {
  return { ...result, outcomes: result.outcomes.map(outcomeWithoutDetails) };
}

/** The outcome without the record of what it names: the browser never needs it. */
function withoutRecord(outcome: CheckOutcome): CheckOutcome {
  if (!outcome.refs && !outcome.redacted) return outcome;
  const out = { ...outcome };
  delete out.refs;
  delete out.redacted;
  return out;
}

/**
 * Stored results as one viewer may see them (FR-083). An outcome that names any request the
 * viewer cannot see shows its version without details; if the lookup fails, every outcome that
 * names a request does. One lookup for all the results, and none when nothing names a request.
 * The check is not re-run.
 */
export async function forViewer<T extends { outcomes: CheckOutcome[] }>(
  results: readonly T[],
  visibleKeys: (keys: string[]) => Promise<string[]>,
): Promise<T[]> {
  const named = [...new Set(results.flatMap((r) => r.outcomes.flatMap((o) => (o.refs ?? []).map((ref) => ref.key))))];
  let visible = new Set<string>();
  if (named.length > 0) {
    try {
      visible = new Set(await visibleKeys(named));
    } catch (error) {
      console.warn(`Could not check which requests the viewer can see: ${String(error)}`);
    }
  }
  return results.map((result) => ({
    ...result,
    outcomes: result.outcomes.map((o) =>
      (o.refs ?? []).every((ref) => visible.has(ref.key)) ? withoutRecord(o) : outcomeWithoutDetails(o),
    ),
  }));
}
