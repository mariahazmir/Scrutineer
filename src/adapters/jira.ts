/**
 * Jira REST wrapper. Forge side effects only; no business rules.
 *
 * `as: "user"` calls Jira with the current user's permissions, so Jira enforces visibility
 * (research R7). `as: "app"` is for triggers, which touch only the issue in the event.
 */
import api, { route, type Route } from '@forge/api';
import type { AttachmentMeta } from '../engine/types';
import { AppError, type ErrorCode } from '../errors';

export type As = 'user' | 'app';

export interface JiraRequestInit {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
}

/** Map an HTTP status from Jira to a resolver error code (contracts/resolvers.md). */
export function statusToErrorCode(status: number): ErrorCode {
  if (status === 401 || status === 403) return 'FORBIDDEN';
  if (status === 404) return 'NOT_FOUND';
  if (status === 400 || status === 409 || status === 422) return 'VALIDATION';
  return 'UPSTREAM';
}

const MESSAGES: Record<ErrorCode, string> = {
  FORBIDDEN: 'You do not have permission to see this in Jira.',
  NOT_FOUND: 'Jira could not find this item, or you cannot see it.',
  VALIDATION: 'Jira rejected the request.',
  UPSTREAM: 'Jira did not respond as expected. Please try again.',
  NOT_CONFIGURED: 'Scrutineer is not configured yet.',
};

/**
 * Call Jira (including /rest/servicedeskapi, which lives on the Jira host) and parse JSON.
 * Throws AppError on any non-2xx status. A 204 or empty body returns undefined.
 */
export async function requestJira<T>(as: As, path: Route, init: JiraRequestInit = {}): Promise<T> {
  const client = as === 'user' ? api.asUser() : api.asApp();
  const headers: Record<string, string> = { Accept: 'application/json' };
  const options: { method: string; headers: Record<string, string>; body?: string } = {
    method: init.method ?? 'GET',
    headers,
  };
  if (init.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(init.body);
  }

  let response: Awaited<ReturnType<typeof client.requestJira>>;
  try {
    response = await client.requestJira(path, options);
  } catch (error) {
    console.error('Jira request failed before a response', error);
    throw new AppError('UPSTREAM', MESSAGES.UPSTREAM);
  }

  if (!response.ok) {
    const code = statusToErrorCode(response.status);
    if (code === 'UPSTREAM') console.error(`Jira responded ${response.status}`);
    throw new AppError(code, MESSAGES[code]);
  }

  if (response.status === 204) return undefined as T;
  const text = await response.text();
  return (text === '' ? undefined : JSON.parse(text)) as T;
}

// ---------------------------------------------------------------------------
// Issue reads and writes (T035)
// ---------------------------------------------------------------------------

/** The issue fields every run needs, whatever the definition. */
export const BASE_FIELDS = ['project', 'status', 'assignee', 'attachment'] as const;

export interface IssueData {
  id: string;
  key: string;
  projectKey: string;
  statusId: string;
  assigneeAccountId: string | null;
  /** Attachment metadata only; content is never fetched here. */
  attachments: AttachmentMeta[];
  /** The requested extra fields, keyed by field ID (missing fields are left out). */
  fields: Record<string, unknown>;
}

interface RawAttachment {
  id: string | number;
  filename?: string;
  mimeType?: string;
  size?: number;
  created?: string;
}

interface RawIssue {
  id: string;
  key: string;
  fields: Record<string, unknown> & {
    project?: { key?: string };
    status?: { id?: string };
    assignee?: { accountId?: string } | null;
    attachment?: RawAttachment[];
  };
}

/** Map Jira's `attachment` field to metadata (listAttachments in tasks.md T035). */
export function toAttachmentMeta(raw: RawAttachment[] | undefined): AttachmentMeta[] {
  return (raw ?? []).map((a) => ({
    id: String(a.id),
    filename: a.filename ?? '',
    mimeType: a.mimeType ?? '',
    size: a.size ?? 0,
    created: a.created ?? '',
  }));
}

/** Read an issue with the base fields plus `extraFields` (only those a definition uses). */
export async function getIssue(
  issueIdOrKey: string,
  extraFields: readonly string[],
  as: As,
): Promise<IssueData> {
  const extra = extraFields.filter((f) => !(BASE_FIELDS as readonly string[]).includes(f));
  const fieldList = [...BASE_FIELDS, ...extra].join(',');
  const issue = await requestJira<RawIssue>(
    as,
    route`/rest/api/3/issue/${issueIdOrKey}?fields=${fieldList}`,
  );
  const fields: Record<string, unknown> = {};
  for (const f of extra) if (f in issue.fields) fields[f] = issue.fields[f];
  return {
    id: String(issue.id),
    key: issue.key,
    projectKey: issue.fields.project?.key ?? '',
    statusId: issue.fields.status?.id ?? '',
    assigneeAccountId: issue.fields.assignee?.accountId ?? null,
    attachments: toAttachmentMeta(issue.fields.attachment),
    fields,
  };
}

/** Write an issue property (used for the JQL-searchable `scrutineer.readiness`, R3). */
export async function setIssueProperty(
  issueIdOrKey: string,
  propertyKey: string,
  value: unknown,
  as: As,
): Promise<void> {
  await requestJira<void>(as, route`/rest/api/3/issue/${issueIdOrKey}/properties/${propertyKey}`, {
    method: 'PUT',
    body: value,
  });
}

interface MyPermissionsResponse {
  permissions?: Record<string, { havePermission?: boolean } | undefined>;
}

/**
 * Whether the current user holds a project permission (research R7), e.g. SERVICEDESK_AGENT
 * for overrides (FR-030). Always asks as the user: an app-level answer would be meaningless.
 */
export async function hasProjectPermission(
  projectKey: string,
  permission: string,
): Promise<boolean> {
  const body = await requestJira<MyPermissionsResponse>(
    'user',
    route`/rest/api/3/mypermissions?projectKey=${projectKey}&permissions=${permission}`,
  );
  return body?.permissions?.[permission]?.havePermission === true;
}
