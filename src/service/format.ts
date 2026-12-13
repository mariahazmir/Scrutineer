/**
 * The internal comment posted after an automatic run with flags (contracts/resolvers.md
 * "Trigger", FR-022). Plain text: one header line, one bullet per flag, then the process-only
 * line (Constitution I). Overridden and information-only outcomes are left out.
 */
import { DISCLAIMER } from '../contracts/disclaimer';
import {
  ROVO_DISCLAIMER,
  type RovoCheckOutput,
  type RovoDefinitionOutput,
  type RovoError,
  type RovoErrorCode,
} from '../contracts/rovo';
import { formatNumber, quotedList } from '../engine/checks/text';
import type { CheckConfig, DefinitionOfReady, ReadinessResult } from '../engine/types';
import { isInfoType } from '../engine/types';

/** The internal comment's last line: the one disclaimer (FR-086). */
export const PROCESS_ONLY_LINE = DISCLAIMER;

const trimStop = (text: string) => text.trim().replace(/\.$/, '');

export function formatInternalComment(result: ReadinessResult): string {
  const flags = result.outcomes.filter((o) => o.outcome === 'flag' && !o.info);
  const lines = [`Scrutineer: Needs attention (${result.flagCount})`];
  for (const flag of flags) {
    const owed = flag.owedBy ? ` (owed by ${flag.owedBy})` : '';
    lines.push(`• ${flag.title}: ${trimStop(flag.reason)}${owed}`);
  }
  lines.push(PROCESS_ONLY_LINE);
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Rovo action output (contracts/rovo.md, T084)
// ---------------------------------------------------------------------------

export interface RovoContext {
  /** The request type's name, or the definition name when Jira's is not known. */
  requestType: string;
  lastSavedResultAt: string | null;
  /** Display names by accountId, for "overridden by". */
  names: Record<string, string>;
}

/**
 * A readiness result in the small shape the agent reads. Flags keep the engine's order, so the
 * agent can report them as given (prompt rule 2).
 */
export function toRovoOutput(result: ReadinessResult, context: RovoContext): RovoCheckOutput {
  const out: RovoCheckOutput = {
    issueKey: result.issueKey,
    overall: result.overall === 'attention' ? 'attention' : 'ready',
    flagCount: result.flagCount,
    requestType: context.requestType,
    flags: [],
    overridden: [],
    passed: [],
    notApplicable: [],
    info: [],
    privacyMode: result.privacyMode,
    persisted: false,
    lastSavedResultAt: context.lastSavedResultAt,
    disclaimer: ROVO_DISCLAIMER,
  };
  for (const o of result.outcomes) {
    // A routing hint that does not apply says nothing to the agent.
    if (o.info) {
      if (o.outcome === 'pass') out.info.push(o.reason);
    }
    else if (o.outcome === 'flag') {
      out.flags.push({
        check: o.title,
        reason: o.reason,
        owedBy: o.owedBy,
        fix: o.fixHint,
        ...(o.evidence ? { evidence: o.evidence } : {}),
      });
    } else if (o.outcome === 'overridden') {
      out.overridden.push({
        check: o.title,
        by: (o.override && context.names[o.override.by]) || 'someone',
        note: o.override?.note ?? '',
      });
    } else if (o.outcome === 'pass') out.passed.push(o.title);
    else out.notApplicable.push({ check: o.title, reason: o.reason });
  }
  return out;
}

const ERROR_MESSAGES: Record<RovoErrorCode, string> = {
  // FR-064: the same words whether the ticket is hidden or does not exist.
  NOT_VISIBLE_OR_NOT_FOUND: 'Scrutineer cannot find that request, or you do not have access to it.',
  NOT_A_REQUEST: 'That issue is not a service request, so there is nothing to check.',
  NO_DEFINITION: 'There is no definition of ready for this request type yet.',
  NOT_CONFIGURED: 'Scrutineer is not set up yet. A Jira admin can set it up in the Scrutineer settings.',
  MISSING_INPUT: 'Say which request to check, for example "Is LEGAL-12 ready?"',
  NO_MATCH: 'No request type matches that name.',
  SEVERAL_MATCHES: 'Several request types match that name. Which one do you mean?',
  UNAVAILABLE: 'Scrutineer could not reach Jira just now. Please try again.',
};

export function rovoError(
  code: RovoErrorCode,
  extra: { requestType?: string; candidates?: string[]; message?: string } = {},
): RovoError {
  let message = extra.message ?? ERROR_MESSAGES[code];
  if (code === 'NO_DEFINITION' && extra.requestType && !extra.message) {
    message = `There is no definition of ready for "${extra.requestType}" yet. A Jira admin can add one in the Scrutineer settings.`;
  }
  return {
    error: code,
    message,
    ...(extra.requestType ? { requestType: extra.requestType } : {}),
    ...(extra.candidates ? { candidates: extra.candidates } : {}),
    disclaimer: ROVO_DISCLAIMER,
  };
}

/** One plain sentence per rule, for "What does ready mean for an NDA?". */
export function describeCheck(check: CheckConfig): string {
  switch (check.type) {
    case 'requiredAttachment':
      return `Requires an attachment whose name contains ${quotedList(check.params.keywords)}.`;
    case 'requiredField':
      return `Requires the ${check.params.fieldName} field to be filled in.`;
    case 'approvalRecorded': {
      const { condition, threshold } = check.params;
      return condition === 'valueAbove' && threshold !== undefined
        ? `Requires a recorded approval when the value is above ${formatNumber(threshold)}.`
        : 'Requires a recorded approval.';
    }
    case 'reviewerAssigned':
      return 'Requires an assignee or a named reviewer.';
    case 'deadline':
      return 'Requires a due date that has not passed.';
    case 'latestVersion':
      return `Requires the newest file to be the only one marked "${check.params.finalKeyword}".`;
    case 'linkedPage':
      return `Requires each linked Confluence page to have at least ${formatNumber(check.params.minContentChars)} characters of content.`;
    case 'placeholderScan':
      return 'Requires no leftover placeholder text, such as [NAME] or TBC, in the .docx drafts.';
    case 'partyNameMatch':
      return 'Requires the counterparty name to appear in the newest .docx draft.';
    case 'signatureBlock':
      return `Requires a signature block (${quotedList(check.params.markers)}) in the newest .docx draft.`;
    case 'referencedAttachments':
      return `Requires every ${quotedList(check.params.labels)} the newest .docx draft refers to, such as "${check.params.labels[0] ?? 'Schedule'} 2", to be attached or included in the draft.`;
    case 'routingHint':
      return `Suggests routing: ${check.params.suggestion}`;
    case 'otherDealNames':
      return "Requires the newest .docx draft not to name another request's counterparty (a sign it was copied from another deal).";
    case 'fieldInDraft':
      return `Requires the request's ${check.params.fieldName} to appear in the newest .docx draft.`;
    case 'priorRequest':
      return `Requires a resolved ${check.params.requestTypeName} request for the same counterparty${check.params.withinDays ? ` in the last ${check.params.withinDays} days` : ''}.`;
    case 'counterpartyHistory':
      return 'Lists earlier requests with the same counterparty and how they ended (information only).';
    case 'linkedWorkActive':
      return "Requires that no linked issue was closed as cancelled, declined, duplicate or won't do.";
    case 'approverAuthority':
      return check.params.groupName
        ? `Requires the approval to be recorded by a member of ${check.params.groupName}, not by the requester.`
        : 'Requires the approval to be recorded by someone other than the requester.';
    case 'playbookCurrent':
      return 'Notes when the linked playbook page was edited after these rules were saved (information only).';
    case 'assetRecord':
      return `Requires the counterparty to be in the ${check.params.objectTypeName} list in Assets${check.params.okStatuses?.length ? `, with an accepted ${check.params.statusAttribute ?? 'status'}` : ''}${check.params.expiryAttribute ? ` and a ${check.params.expiryAttribute} that has not passed` : ''}.`;
  }
}

export function toDefinitionExplanation(
  definition: DefinitionOfReady,
  requestType: string,
): RovoDefinitionOutput {
  return {
    requestType,
    version: definition.version,
    rules: definition.checks.map((c) => ({
      title: c.title,
      owedBy: isInfoType(c.type) ? null : (c.owedBy ?? null),
      enabled: c.enabled,
      plain: describeCheck(c),
    })),
    disclaimer: ROVO_DISCLAIMER,
  };
}
