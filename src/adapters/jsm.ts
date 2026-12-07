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
