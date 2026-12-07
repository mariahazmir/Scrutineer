/**
 * Forge entry points for the Rovo actions. Forge calls them as `(payload, context)`; the thin
 * wrappers keep the real ports and stop any extra argument reaching the `ports` parameter.
 * The log line records only which action ran and its outcome code, never ticket content.
 */
import {
  explainDefinitionOfReady,
  runScrutineeringCheck,
  type ActionContext,
  type ActionPayload,
} from './actions';

const outcome = (out: object) => ('error' in out ? String(out.error) : 'ok');

export async function runCheckAction(payload: ActionPayload, context: ActionContext) {
  const out = await runScrutineeringCheck(payload, context);
  console.log(`rovo run-scrutineering-check: ${outcome(out)}`);
  return out;
}

export async function explainDefinitionAction(payload: ActionPayload, context: ActionContext) {
  const out = await explainDefinitionOfReady(payload, context);
  console.log(`rovo explain-definition-of-ready: ${outcome(out)}`);
  return out;
}
