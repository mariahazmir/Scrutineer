/**
 * Jira REST wrapper. Forge side effects only; no business rules.
 *
 * `as: "user"` calls Jira with the current user's permissions, so Jira enforces visibility
 * (research R7). `as: "app"` is for triggers, which touch only the issue in the event.
 */
import api, { type Route } from '@forge/api';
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
