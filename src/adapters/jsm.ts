/**
 * Jira Service Management REST calls (research R10). Forge side effects only.
 */
import { route } from '@forge/api';
import type { ApprovalInfo } from '../engine/types';
import { AppError } from '../errors';
import { requestJira, type As } from './jira';

export interface RequestTypeInfo {
  id: string;
  name: string;
  issueTypeId: string;
}

interface JsmPage<T> {
  values: T[];
  isLastPage: boolean;
  start: number;
  size: number;
}

/** Safety cap on pagination, far above any realistic service desk. */
const MAX_PAGES = 20;
const PAGE_SIZE = 50;

/**
 * The request type of an issue, or null when the issue is not a JSM request (Jira answers 404
 * for those). A null request type makes the engine return `not-a-request`.
 */
export async function getRequest(
  issueIdOrKey: string,
  as: As,
): Promise<{ requestTypeId: string | null }> {
  try {
    const request = await requestJira<{ requestTypeId?: string | number }>(
      as,
      route`/rest/servicedeskapi/request/${issueIdOrKey}`,
    );
    const id = request?.requestTypeId;
    return { requestTypeId: id === undefined || id === null ? null : String(id) };
  } catch (error) {
    if (error instanceof AppError && error.code === 'NOT_FOUND') return { requestTypeId: null };
    throw error;
  }
}

/**
 * A customer request as its viewer sees it on the portal, or null when the viewer cannot see it
 * (Jira answers 403 or 404 alike). Asked as the user, so Jira decides visibility (portal panel).
 */
export async function getPortalRequest(
  issueKey: string,
  as: As,
): Promise<{ issueId: string; serviceDeskId: string } | null> {
  try {
    const request = await requestJira<{ issueId?: string | number; serviceDeskId?: string | number }>(
      as,
      route`/rest/servicedeskapi/request/${issueKey}`,
    );
    if (request?.issueId === undefined || request.serviceDeskId === undefined) return null;
    return { issueId: String(request.issueId), serviceDeskId: String(request.serviceDeskId) };
  } catch (error) {
    if (error instanceof AppError && (error.code === 'NOT_FOUND' || error.code === 'FORBIDDEN')) {
      return null;
    }
    throw error;
  }
}

/** Every request type of a service desk, across all pages. */
export async function listRequestTypes(serviceDeskId: string, as: As): Promise<RequestTypeInfo[]> {
  const types: RequestTypeInfo[] = [];
  let start = 0;
  for (let page = 0; page < MAX_PAGES; page++) {
    const result = await requestJira<JsmPage<{ id: string; name: string; issueTypeId: string }>>(
      as,
      route`/rest/servicedeskapi/servicedesk/${serviceDeskId}/requesttype?start=${String(start)}&limit=${String(PAGE_SIZE)}`,
    );
    for (const t of result.values)
      types.push({ id: String(t.id), name: t.name, issueTypeId: String(t.issueTypeId) });
    if (result.isLastPage || result.values.length === 0) break;
    start += result.values.length;
  }
  return types;
}

/**
 * Approvals on a request (research R4). Returns null when they cannot be read, so the
 * approval check reports "Could not verify" instead of guessing.
 */
export async function getApprovals(issueIdOrKey: string, as: As): Promise<ApprovalInfo[] | null> {
  const approvals: ApprovalInfo[] = [];
  let start = 0;
  try {
    for (let page = 0; page < MAX_PAGES; page++) {
      const result = await requestJira<JsmPage<{ name?: string; finalDecision?: string }>>(
        as,
        route`/rest/servicedeskapi/request/${issueIdOrKey}/approval?start=${String(start)}&limit=${String(PAGE_SIZE)}`,
      );
      for (const a of result.values) {
        approvals.push({ name: a.name ?? '', finalDecision: a.finalDecision ?? '' });
      }
      if (result.isLastPage || result.values.length === 0) break;
      start += result.values.length;
    }
  } catch (error) {
    if (error instanceof AppError) return null;
    throw error;
  }
  return approvals;
}

export interface ServiceDeskInfo {
  id: string;
  projectKey: string;
  projectName: string;
}

/** Every service desk the caller can see, across all pages (the admin project picker). */
export async function listServiceDesks(as: As = 'user'): Promise<ServiceDeskInfo[]> {
  const desks: ServiceDeskInfo[] = [];
  let start = 0;
  for (let page = 0; page < MAX_PAGES; page++) {
    const result = await requestJira<
      JsmPage<{ id: string | number; projectKey: string; projectName: string }>
    >(
      as,
      route`/rest/servicedeskapi/servicedesk?start=${String(start)}&limit=${String(PAGE_SIZE)}`,
    );
    for (const d of result.values) {
      desks.push({ id: String(d.id), projectKey: d.projectKey, projectName: d.projectName });
    }
    if (result.isLastPage || result.values.length === 0) break;
    start += result.values.length;
  }
  return desks;
}

/** Atlassian Document Format for plain text: one paragraph, lines joined by hard breaks. */
export function plainTextToAdf(text: string) {
  const content: unknown[] = [];
  text.split('\n').forEach((line, i) => {
    if (i > 0) content.push({ type: 'hardBreak' });
    if (line !== '') content.push({ type: 'text', text: line });
  });
  return { type: 'doc', version: 1, content: [{ type: 'paragraph', content }] };
}

/**
 * Add an internal (agent-only) comment (research R11, FR-022). Uses the JSM API with
 * `public: false`. If that is refused, falls back to a Jira comment marked internal with the
 * `sd.public.comment` property. Returns which route worked.
 */
export async function addInternalComment(
  issueIdOrKey: string,
  body: string,
  as: As = 'app',
): Promise<'servicedesk' | 'jira'> {
  try {
    await requestJira(as, route`/rest/servicedeskapi/request/${issueIdOrKey}/comment`, {
      method: 'POST',
      body: { body, public: false },
    });
    return 'servicedesk';
  } catch (error) {
    if (!(error instanceof AppError) || error.code === 'UPSTREAM') throw error;
    console.warn(`JSM comment refused (${error.code}); using a Jira internal comment instead`);
  }
  await requestJira(as, route`/rest/api/3/issue/${issueIdOrKey}/comment`, {
    method: 'POST',
    body: {
      body: plainTextToAdf(body),
      properties: [{ key: 'sd.public.comment', value: { internal: true } }],
    },
  });
  return 'jira';
}
