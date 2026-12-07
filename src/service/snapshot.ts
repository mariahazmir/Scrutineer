/**
 * Build the IssueSnapshot the engine evaluates (T036). Fetches in parallel where it can and
 * reads only the fields the definition references (plan.md Key Design Decision 2).
 */
import type { As } from '../adapters/jira';
import type {
  CheckConfig,
  DataKind,
  DefinitionOfReady,
  IssueSnapshot,
  Settings,
} from '../engine/types';
import type { Ports } from './ports';
import { todayIn } from './time';

/** Field IDs an enabled check reads, sorted and without duplicates. */
export function referencedFields(definition: DefinitionOfReady | null): string[] {
  const ids = new Set<string>();
  for (const check of definition?.checks ?? []) {
    if (check.enabled) for (const id of fieldsOf(check)) ids.add(id);
  }
  return [...ids].sort();
}

function fieldsOf(check: CheckConfig): string[] {
  switch (check.type) {
    case 'requiredField':
    case 'partyNameMatch':
      return [check.params.fieldId];
    case 'approvalRecorded':
      return [check.params.fieldId, check.params.valueFieldId].filter(isString);
    case 'reviewerAssigned':
      return [check.params.reviewerFieldId].filter(isString);
    case 'deadline':
      return [check.params.dueFieldId || 'duedate'];
    case 'routingHint':
      return [check.params.valueFieldId].filter(isString);
    default:
      return [];
  }
}

const isString = (v: unknown): v is string => typeof v === 'string' && v !== '';

/** True when an enabled check reads approvals from JSM. */
export function needsJsmApprovals(definition: DefinitionOfReady | null): boolean {
  return (definition?.checks ?? []).some(
    (c) => c.enabled && c.type === 'approvalRecorded' && c.params.source === 'jsm',
  );
}

export interface SnapshotResult {
  snapshot: IssueSnapshot;
  definition: DefinitionOfReady | null;
}

/**
 * Resolve the request type and its definition, then read the issue (and approvals when
 * needed) in parallel. `today` is computed in the configured time zone.
 */
export async function buildSnapshot(
  issueId: string,
  settings: Pick<Settings, 'privacyMode' | 'timeZone'>,
  as: As,
  ports: Ports,
  now: Date,
): Promise<SnapshotResult> {
  const { requestTypeId } = await ports.getRequest(issueId, as);
  const definition = requestTypeId
    ? ((await ports.store.getDefinition(requestTypeId)) ?? null)
    : null;

  const wantApprovals = needsJsmApprovals(definition);
  const [issue, approvals] = await Promise.all([
    ports.getIssue(issueId, referencedFields(definition), as),
    wantApprovals ? ports.getApprovals(issueId, as) : Promise.resolve([]),
  ]);

  const dataRead: DataKind[] = ['fields', 'attachmentMeta'];
  if (wantApprovals) dataRead.push('approvals');

  const snapshot: IssueSnapshot = {
    issueId: issue.id,
    issueKey: issue.key,
    projectKey: issue.projectKey,
    requestTypeId,
    statusId: issue.statusId,
    assigneeAccountId: issue.assigneeAccountId,
    fields: issue.fields,
    attachments: issue.attachments,
    approvals,
    // Linked pages (C-7) and document text (C-8..C-10) are read from Phase 7 on.
    linkedPages: [],
    documents: settings.privacyMode ? null : [],
    skippedDocuments: [],
    today: todayIn(now, settings.timeZone),
    dataRead,
  };
  return { snapshot, definition };
}
