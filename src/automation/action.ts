/**
 * "Run Scrutineer check" as a Jira Automation step (automation:actionProvider).
 *
 * The rule passes the issue key, usually `{{issue.key}}`. Automation gives the function only
 * its inputs, not a user, so the check runs as the app, like the automatic check at handoff,
 * and is saved: the panel, the JQL fields and the workflow gate all see the new result.
 * Only the configured service project is checked. The outputs are coarse (state, count and
 * flagged check titles with their owners), never reasons, evidence or document text, because
 * whoever writes the rule may put them in a comment or a message.
 */
import { DISCLAIMER } from '../contracts/disclaimer';
import { AppError } from '../errors';
import { defaultPorts, type Ports } from '../service/ports';
import { NOT_CONFIGURED_MESSAGE, runCheck } from '../service/runCheck';

export interface AutomationPayload {
  issueKey?: unknown;
}

/** Declared as outputs in manifest.yml; Automation shows them as smart values. */
export interface AutomationOutput {
  issueKey: string;
  /** "ready", "attention" or "no-definition". */
  overall: 'ready' | 'attention' | 'no-definition';
  flagCount: number;
  /** "Quote attached (Requester); Reviewer assigned (Preparer)", or "" when none. */
  flaggedChecks: string;
  /** The one disclaimer (FR-086), for rules that post the result somewhere. */
  disclaimer: string;
}

/** Automation stops the rule and emails its owner with these messages. */
export interface AutomationFailure {
  errors: { message: string }[];
}

const ISSUE_KEY = /^[A-Z][A-Z0-9_]*-[1-9]\d*$/;

const fail = (message: string): AutomationFailure => ({ errors: [{ message }] });

export async function runAutomationCheck(
  payload: AutomationPayload | undefined,
  ports: Ports = defaultPorts(),
): Promise<AutomationOutput | AutomationFailure> {
  const key = typeof payload?.issueKey === 'string' ? payload.issueKey.trim().toUpperCase() : '';
  if (!ISSUE_KEY.test(key)) {
    return fail('Scrutineer needs an issue key, for example {{issue.key}}.');
  }
  try {
    const settings = await ports.store.getSettings();
    if (!settings) return fail(NOT_CONFIGURED_MESSAGE);
    if (!key.startsWith(`${settings.projectKey}-`)) {
      return fail(`${key} is not in ${settings.projectKey}, the project Scrutineer checks.`);
    }

    let issueId: string;
    try {
      issueId = (await ports.getIssue(key, [], 'app')).id;
    } catch (error) {
      if (error instanceof AppError && error.code === 'NOT_FOUND') {
        return fail(`Jira could not find ${key}.`);
      }
      throw error;
    }

    const { result } = await runCheck({ issueId, trigger: 'auto', as: 'app', persist: true }, ports);
    if (result.overall === 'not-a-request') {
      return fail(`${key} is not a service request, so Scrutineer has nothing to check.`);
    }
    const flagged = result.outcomes.filter((o) => o.outcome === 'flag' && !o.info);
    return {
      issueKey: key,
      overall: result.overall,
      flagCount: result.flagCount,
      flaggedChecks: flagged
        .map((o) => (o.owedBy ? `${o.title} (${o.owedBy})` : o.title))
        .join('; '),
      disclaimer: DISCLAIMER,
    };
  } catch (error) {
    console.error('Automation check failed', error instanceof AppError ? error.code : error);
    return fail('Scrutineer could not run the check just now. Try the rule again later.');
  }
}

/** Forge entry point. Logs only the outcome, never ticket content. */
export async function automationCheckAction(payload: AutomationPayload) {
  const out = await runAutomationCheck(payload);
  console.log(`automation check: ${'errors' in out ? 'error' : out.overall}`);
  return out;
}
