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
    throw new AppError(code, MESSAGES[code], undefined, response.status);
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

/**
 * Download an attachment's bytes (research R8). `redirect=false` makes Jira return the content
 * itself instead of a redirect to the media service. The caller keeps the bytes in memory only.
 */
export async function downloadAttachment(attachmentId: string, as: As): Promise<Uint8Array> {
  const client = as === 'user' ? api.asUser() : api.asApp();
  let response: Awaited<ReturnType<typeof client.requestJira>>;
  try {
    response = await client.requestJira(
      route`/rest/api/3/attachment/content/${attachmentId}?redirect=false`,
      { headers: { Accept: '*/*' } },
    );
  } catch (error) {
    console.error('Attachment download failed before a response', error);
    throw new AppError('UPSTREAM', MESSAGES.UPSTREAM);
  }
  if (!response.ok) {
    const code = statusToErrorCode(response.status);
    throw new AppError(code, MESSAGES[code]);
  }
  return new Uint8Array(await response.arrayBuffer());
}

export interface RemoteLink {
  url: string;
  globalId?: string;
  applicationType?: string;
}

interface RawRemoteLink {
  globalId?: string;
  application?: { type?: string };
  object?: { url?: string };
}

/** The issue's web links and app links, such as linked Confluence pages (research R9). */
export async function getRemoteLinks(issueIdOrKey: string, as: As): Promise<RemoteLink[]> {
  const raw = await requestJira<RawRemoteLink[]>(as, route`/rest/api/3/issue/${issueIdOrKey}/remotelink`);
  return (raw ?? [])
    .filter((l) => typeof l.object?.url === 'string')
    .map((l) => ({
      url: l.object?.url ?? '',
      ...(l.globalId ? { globalId: l.globalId } : {}),
      ...(l.application?.type ? { applicationType: l.application.type } : {}),
    }));
}

/** This site's base URL, e.g. "https://example.atlassian.net". */
export async function getSiteUrl(as: As): Promise<string> {
  const info = await requestJira<{ baseUrl?: string }>(as, route`/rest/api/3/serverInfo`);
  return info?.baseUrl ?? '';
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

/** Read an issue property's value, or null when it was never set. */
export async function getIssueProperty(
  issueIdOrKey: string,
  propertyKey: string,
  as: As,
): Promise<unknown> {
  try {
    const body = await requestJira<{ value?: unknown }>(
      as,
      route`/rest/api/3/issue/${issueIdOrKey}/properties/${propertyKey}`,
    );
    return body?.value ?? null;
  } catch (error) {
    if (error instanceof AppError && error.code === 'NOT_FOUND') return null;
    throw error;
  }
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

interface PermissionCheckResponse {
  projectPermissions?: { permission?: string; issues?: (number | string)[] }[];
}

/**
 * Whether a given user can browse an issue, asked as the app (research R7 fallback for Rovo
 * actions, where calling Jira as the user may not be possible). The accountId must come from
 * the Forge context, never from LLM-extracted inputs.
 */
export async function canBrowseIssue(accountId: string, issueId: string): Promise<boolean> {
  const body = await requestJira<PermissionCheckResponse>('app', route`/rest/api/3/permissions/check`, {
    method: 'POST',
    body: {
      accountId,
      projectPermissions: [{ permissions: ['BROWSE_PROJECTS'], issues: [Number(issueId)] }],
    },
  });
  return (body?.projectPermissions ?? []).some(
    (p) => p.permission === 'BROWSE_PROJECTS' && (p.issues ?? []).map(String).includes(issueId),
  );
}

/** Display names by accountId (for "overridden by"). Unknown accounts are left out. */
export async function getDisplayNames(
  accountIds: readonly string[],
  as: As,
): Promise<Record<string, string>> {
  const unique = [...new Set(accountIds)].slice(0, 50);
  if (unique.length === 0) return {};
  // Forge's route escapes interpolated strings but passes URLSearchParams through as a query.
  const query = new URLSearchParams(unique.map((id): [string, string] => ['accountId', id]));
  query.set('maxResults', '50');
  const body = await requestJira<{ values?: { accountId?: string; displayName?: string }[] }>(
    as,
    route`/rest/api/3/user/bulk?${query}`,
  );
  const names: Record<string, string> = {};
  for (const u of body?.values ?? []) {
    if (u.accountId && u.displayName) names[u.accountId] = u.displayName;
  }
  return names;
}

/** Whether the current user holds a global permission, e.g. ADMINISTER for the admin page. */
export async function hasGlobalPermission(permission: string): Promise<boolean> {
  const body = await requestJira<MyPermissionsResponse>(
    'user',
    route`/rest/api/3/mypermissions?permissions=${permission}`,
  );
  return body?.permissions?.[permission]?.havePermission === true;
}

// ---------------------------------------------------------------------------
// Admin lookups (T057)
// ---------------------------------------------------------------------------

export interface StatusInfo {
  id: string;
  name: string;
}

interface RawIssueTypeStatuses {
  statuses?: { id?: string | number; name?: string }[];
}

/**
 * Every status used by the project's workflows, once each, in first-seen order. Jira lists
 * statuses per issue type, so the same status usually appears several times.
 */
export async function listProjectStatuses(
  projectKey: string,
  as: As = 'user',
): Promise<StatusInfo[]> {
  const byType = await requestJira<RawIssueTypeStatuses[]>(
    as,
    route`/rest/api/3/project/${projectKey}/statuses`,
  );
  const seen = new Map<string, StatusInfo>();
  for (const type of byType ?? []) {
    for (const s of type.statuses ?? []) {
      if (s.id === undefined) continue;
      const id = String(s.id);
      if (!seen.has(id)) seen.set(id, { id, name: s.name ?? id });
    }
  }
  return [...seen.values()];
}

export interface FieldInfo {
  id: string;
  name: string;
  /** The schema type, e.g. "number", "string", "option", "user", "date". Empty if unknown. */
  type: string;
}

interface RawField {
  id: string;
  name?: string;
  schema?: { type?: string };
}

/** Every field on the site, sorted by name, for the field pickers. */
export async function listFields(as: As = 'user'): Promise<FieldInfo[]> {
  const fields = await requestJira<RawField[]>(as, route`/rest/api/3/field`);
  return (fields ?? [])
    .map((f) => ({ id: String(f.id), name: f.name ?? String(f.id), type: f.schema?.type ?? '' }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
