/**
 * Reads for the context checks (User Story 8, FR-073..FR-080): other requests in the project,
 * linked issues, who recorded an approval, group membership, a playbook page's last edit and
 * Assets records. Forge side effects only; the service decides what they mean.
 *
 * With `as: "user"` Jira and Confluence apply the signed-in user's permissions, so a manual
 * run never sees a request the user cannot browse.
 */
import api, { route } from '@forge/api';
import type { AssetRecord, LinkedIssue, OtherRequest } from '../engine/types';
import { AppError, SourceUnavailable, isAppError } from '../errors';
import { failIfNotInstalled } from './confluence';
import { requestJira, statusToErrorCode, type As } from './jira';

/** Most other requests read for one run (FR-073). */
export const OTHER_REQUESTS_MAX = 200;
const SEARCH_PAGE = 100;

interface RawSearch {
  issues?: { id: string; key: string; fields: Record<string, unknown> }[];
  nextPageToken?: string;
  isLast?: boolean;
}

function jqlString(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

let requestTypeFieldCache: string | null | undefined;

/** The JSM "Request Type" field's ID on this site (usually customfield_10010). */
export async function requestTypeFieldId(as: As): Promise<string | null> {
  if (requestTypeFieldCache !== undefined) return requestTypeFieldCache;
  const fields = await requestJira<{ id: string; schema?: { custom?: string } }[]>(as, route`/rest/api/3/field`);
  requestTypeFieldCache =
    fields.find((f) => f.schema?.custom === 'com.atlassian.servicedesk:vp-origin')?.id ?? null;
  return requestTypeFieldCache;
}

function text(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(text).filter(Boolean).join(', ');
  if (value && typeof value === 'object') {
    const r = value as Record<string, unknown>;
    for (const k of ['value', 'name', 'displayName']) if (typeof r[k] === 'string') return r[k] as string;
  }
  return '';
}

const day = (iso: unknown) => (typeof iso === 'string' && iso.length >= 10 ? iso.slice(0, 10) : null);

async function searchAll(as: As, jql: string, fields: string[], max: number) {
  const issues: NonNullable<RawSearch['issues']> = [];
  let nextPageToken: string | undefined;
  while (issues.length < max) {
    const page = await requestJira<RawSearch>(as, route`/rest/api/3/search/jql`, {
      method: 'POST',
      body: { jql, fields, maxResults: Math.min(SEARCH_PAGE, max - issues.length), ...(nextPageToken ? { nextPageToken } : {}) },
    });
    issues.push(...(page.issues ?? []));
    if (page.isLast !== false || !page.nextPageToken || (page.issues ?? []).length === 0) break;
    nextPageToken = page.nextPageToken;
  }
  return issues;
}

/** Requests in the project with the counterparty field filled in, from the newest 200. */
export async function searchCounterpartyRequests(
  projectKey: string,
  counterpartyFieldId: string,
  as: As,
): Promise<OtherRequest[]> {
  const rtField = await requestTypeFieldId(as);
  const fields = [counterpartyFieldId, 'status', 'resolution', 'resolutiondate', 'created', ...(rtField ? [rtField] : [])];
  // No clause on the counterparty field: many sites leave custom text fields unsearchable, and
  // JQL then rejects the whole query. Empty counterparties are dropped below instead.
  const jql = `project = ${jqlString(projectKey)} ORDER BY created DESC`;
  const issues = await searchAll(as, jql, fields, OTHER_REQUESTS_MAX);
  return issues.map((i) => {
    const f = i.fields;
    const status = (f.status ?? {}) as { name?: string; statusCategory?: { key?: string } };
    const rt = rtField ? ((f[rtField] ?? {}) as { requestType?: { id?: string | number; name?: string } }) : {};
    return {
      key: i.key,
      counterparty: text(f[counterpartyFieldId]),
      requestTypeId: rt.requestType?.id !== undefined ? String(rt.requestType.id) : null,
      requestTypeName: rt.requestType?.name ?? null,
      statusName: status.name ?? '',
      statusCategory: status.statusCategory?.key ?? '',
      resolution: text(f.resolution) || null,
      resolvedOn: day(f.resolutiondate),
      createdOn: day(f.created) ?? '',
    };
  }).filter((r) => r.counterparty.trim() !== '');
}

interface RawLink {
  type?: { inward?: string; outward?: string };
  inwardIssue?: { key?: string };
  outwardIssue?: { key?: string };
}

/** Issues linked to this one, with their resolution (a second search, since links omit it). */
export async function getLinkedIssues(issueIdOrKey: string, as: As): Promise<LinkedIssue[]> {
  const issue = await requestJira<{ fields: { issuelinks?: RawLink[] } }>(
    as,
    route`/rest/api/3/issue/${issueIdOrKey}?fields=issuelinks`,
  );
  const links = (issue.fields.issuelinks ?? []).flatMap((l) => {
    if (l.outwardIssue?.key) return [{ key: l.outwardIssue.key, linkType: l.type?.outward ?? 'is linked to' }];
    if (l.inwardIssue?.key) return [{ key: l.inwardIssue.key, linkType: l.type?.inward ?? 'is linked to' }];
    return [];
  });
  if (links.length === 0) return [];
  const keys = [...new Set(links.map((l) => l.key))].slice(0, 50);
  const found = await searchAll(as, `key in (${keys.map(jqlString).join(', ')})`, ['summary', 'status', 'resolution'], 50);
  const byKey = new Map(found.map((i) => [i.key, i.fields]));
  return links.flatMap((l) => {
    const f = byKey.get(l.key);
    if (!f) return [];
    const status = (f.status ?? {}) as { name?: string; statusCategory?: { key?: string } };
    return [{
      key: l.key,
      summary: text(f.summary),
      linkType: l.linkType,
      statusName: status.name ?? '',
      statusCategory: status.statusCategory?.key ?? '',
      resolution: text(f.resolution) || null,
    }];
  });
}

export interface Actor {
  accountId: string;
  displayName: string;
  /** ISO datetime. */
  at: string;
}

/** The issue's reporter and creation time. */
export async function getReporter(issueIdOrKey: string, as: As): Promise<Actor | null> {
  const issue = await requestJira<{ fields: { reporter?: { accountId?: string; displayName?: string } | null; created?: string } }>(
    as,
    route`/rest/api/3/issue/${issueIdOrKey}?fields=reporter,created`,
  );
  const r = issue.fields.reporter;
  return r?.accountId ? { accountId: r.accountId, displayName: r.displayName ?? '', at: issue.fields.created ?? '' } : null;
}

interface RawApproval {
  finalDecision?: string;
  completedDate?: { iso8601?: string };
  approvers?: { approver?: { accountId?: string; displayName?: string }; approverDecision?: string }[];
}

/** Everyone who approved a JSM approval on the request. */
export async function getApprovers(issueIdOrKey: string, as: As): Promise<Actor[]> {
  const page = await requestJira<{ values?: RawApproval[] }>(
    as,
    route`/rest/servicedeskapi/request/${issueIdOrKey}/approval?limit=50`,
  );
  return (page.values ?? []).flatMap((a) =>
    (a.approvers ?? [])
      .filter((p) => p.approverDecision === 'approved' && p.approver?.accountId)
      .map((p) => ({
        accountId: p.approver?.accountId ?? '',
        displayName: p.approver?.displayName ?? '',
        at: a.completedDate?.iso8601 ?? '',
      })),
  );
}

export interface FieldChange extends Actor {
  to: string;
}

interface RawChangelog {
  values?: { author?: { accountId?: string; displayName?: string }; created?: string; items?: { fieldId?: string; field?: string; toString?: string | null }[] }[];
  isLast?: boolean;
  total?: number;
}

/** Every change to one field, oldest first (up to 500 history entries). */
export async function getFieldChanges(issueIdOrKey: string, fieldId: string, as: As): Promise<FieldChange[]> {
  const changes: FieldChange[] = [];
  for (let startAt = 0, page = 0; page < 5; page++) {
    const log = await requestJira<RawChangelog>(
      as,
      route`/rest/api/3/issue/${issueIdOrKey}/changelog?startAt=${String(startAt)}&maxResults=100`,
    );
    const values = log.values ?? [];
    for (const entry of values) {
      for (const item of entry.items ?? []) {
        if (item.fieldId === fieldId && entry.author?.accountId) {
          changes.push({
            accountId: entry.author.accountId,
            displayName: entry.author.displayName ?? '',
            at: entry.created ?? '',
            to: item.toString ?? '',
          });
        }
      }
    }
    if (log.isLast !== false || values.length === 0) break;
    startAt += values.length;
  }
  return changes;
}

/** Names of the user's Jira groups. */
export async function getUserGroups(accountId: string, as: As): Promise<string[]> {
  const groups = await requestJira<{ name?: string }[]>(as, route`/rest/api/3/user/groups?accountId=${accountId}`);
  return (groups ?? []).map((g) => g.name ?? '').filter(Boolean);
}

export interface PageVersion {
  title: string;
  lastEdited: string;
  authorId: string;
}

/** A Confluence page's title and latest version, or null when missing or hidden. */
export async function getPageVersion(pageId: string, as: As): Promise<PageVersion | null> {
  const client = as === 'user' ? api.asUser() : api.asApp();
  let response: Awaited<ReturnType<typeof client.requestConfluence>>;
  try {
    response = await client.requestConfluence(route`/wiki/api/v2/pages/${pageId}`, {
      headers: { Accept: 'application/json' },
    });
  } catch (error) {
    console.error('Confluence request failed before a response', error);
    await failIfNotInstalled();
    throw new AppError('UPSTREAM', 'Confluence did not respond as expected.');
  }
  if (response.status === 403 || response.status === 401) await failIfNotInstalled();
  if (response.status === 404 || response.status === 403 || response.status === 401) return null;
  if (!response.ok) throw new AppError(statusToErrorCode(response.status), 'Confluence did not respond as expected.');
  const page = (await response.json()) as { title?: string; version?: { createdAt?: string; authorId?: string } };
  return { title: page.title ?? '', lastEdited: page.version?.createdAt ?? '', authorId: page.version?.authorId ?? '' };
}

interface RawAttributeValue {
  value?: unknown;
  displayValue?: string;
  status?: { name?: string };
  referencedObject?: { label?: string };
}

interface RawAssetObject {
  objectKey?: string;
  label?: string;
  attributes?: {
    objectTypeAttributeId?: string | number;
    objectTypeAttribute?: { name?: string };
    objectAttributeValues?: RawAttributeValue[];
  }[];
}

let workspaceCache: string | null | undefined;

/** The site's Assets workspace; SourceUnavailable("assetsAbsent") when the site has none (FR-080). */
async function assetsWorkspace(as: As): Promise<string> {
  if (workspaceCache) return workspaceCache;
  let page: { values?: { workspaceId?: string }[] };
  try {
    page = await requestJira(as, route`/rest/servicedeskapi/assets/workspace`);
  } catch (error) {
    if (isAppError(error) && error.status === 404) throw new SourceUnavailable('assetsAbsent');
    throw error;
  }
  workspaceCache = page?.values?.[0]?.workspaceId ?? null;
  if (!workspaceCache) throw new SourceUnavailable('assetsAbsent');
  return workspaceCache;
}

function attributeText(v: RawAttributeValue | undefined): string {
  if (!v) return '';
  if (v.status?.name) return v.status.name;
  if (v.referencedObject?.label) return v.referencedObject.label;
  if (typeof v.value === 'string' || typeof v.value === 'number' || typeof v.value === 'boolean') return String(v.value);
  return v.displayValue ?? '';
}

/** Objects of an Assets object type whose name is like `name` (AQL), with attributes by name. */
export async function findAssets(objectTypeName: string, name: string, as: As): Promise<AssetRecord[]> {
  const workspaceId = await assetsWorkspace(as);
  const qlQuery = `objectType = ${jqlString(objectTypeName)} AND Name LIKE ${jqlString(name)}`;
  let result: { values?: RawAssetObject[]; objectTypeAttributes?: { id?: string | number; name?: string }[] };
  try {
    result = await requestJira(
      as,
      route`/jsm/assets/workspace/${workspaceId}/v1/object/aql?maxResults=25&includeAttributes=true`,
      { method: 'POST', body: { qlQuery } },
    );
  } catch (error) {
    // Assets is there but refuses: usually the app has no role on the schema.
    if (isAppError(error) && (error.status === 401 || error.status === 403)) {
      throw new SourceUnavailable('assetsNoAccess');
    }
    throw error;
  }
  const names = new Map((result.objectTypeAttributes ?? []).map((a) => [String(a.id), a.name ?? '']));
  return (result.values ?? []).map((o) => {
    const attributes: Record<string, string> = {};
    for (const a of o.attributes ?? []) {
      const attrName = a.objectTypeAttribute?.name ?? names.get(String(a.objectTypeAttributeId)) ?? '';
      if (attrName) attributes[attrName] = attributeText(a.objectAttributeValues?.[0]);
    }
    return { objectKey: o.objectKey ?? '', label: o.label ?? '', attributes };
  });
}

/** Jira's bulk fetch takes at most 100 issues per call. */
const BULK_MAX = 100;

/**
 * Which of these issue keys the caller can see (FR-083). Uses bulk fetch, not a JQL `key in (…)`
 * search: JQL rejects the whole query when one key is hidden, while bulk fetch returns the visible
 * issues and lists the rest as errors.
 */
export async function visibleIssueKeys(keys: readonly string[], as: As): Promise<string[]> {
  const unique = [...new Set(keys)];
  const visible: string[] = [];
  for (let i = 0; i < unique.length; i += BULK_MAX) {
    const body = await requestJira<{ issues?: { key?: string }[] }>(as, route`/rest/api/3/issue/bulkfetch`, {
      method: 'POST',
      body: { issueIdsOrKeys: unique.slice(i, i + BULK_MAX), fields: ['summary'] },
    });
    for (const issue of body?.issues ?? []) if (issue.key) visible.push(issue.key.toUpperCase());
  }
  return unique.filter((key) => visible.includes(key.toUpperCase()));
}
