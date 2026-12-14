/**
 * Confluence page length for the linked-page check (research R9, T081). The page body is read
 * only to measure it and is dropped straight away: it is never stored, logged or returned.
 */
import api, { route } from '@forge/api';
import type { As } from './jira';
import { statusToErrorCode } from './jira';
import { AppError, SourceUnavailable } from '../errors';

/**
 * After a 401/403, or a call that failed before a response: is Scrutineer installed on
 * Confluence at all? The install link installs one product at a time, so a Jira-only install
 * refuses every Confluence call (FR-088). Asking as the app for any one page tells the two apart.
 */
export async function confluenceInstalled(): Promise<boolean> {
  try {
    const response = await api.asApp().requestConfluence(route`/wiki/api/v2/pages?limit=1`, {
      headers: { Accept: 'application/json' },
    });
    return response.status !== 401 && response.status !== 403;
  } catch {
    return false;
  }
}

/** Throw SourceUnavailable when Confluence refused because the app is not installed there. */
export async function failIfNotInstalled(): Promise<void> {
  if (!(await confluenceInstalled())) throw new SourceUnavailable('confluenceNotInstalled');
}

/** Visible text length of a storage-format (XHTML) body: tags removed, entities as one character. */
export function storageTextLength(storage: string): number {
  return storage
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, 'x')
    .replace(/\s+/g, ' ')
    .trim().length;
}

interface PageResponse {
  body?: { storage?: { value?: string } };
}

/**
 * The page's text length, or null when the page does not exist or the caller cannot see it.
 * Other failures throw, so the check says "Could not verify" rather than "missing".
 */
export async function getPageContentLength(pageId: string, as: As): Promise<number | null> {
  const client = as === 'user' ? api.asUser() : api.asApp();
  let response: Awaited<ReturnType<typeof client.requestConfluence>>;
  try {
    response = await client.requestConfluence(
      route`/wiki/api/v2/pages/${pageId}?body-format=storage`,
      { headers: { Accept: 'application/json' } },
    );
  } catch (error) {
    console.error('Confluence request failed before a response', error);
    await failIfNotInstalled();
    throw new AppError('UPSTREAM', 'Confluence did not respond as expected.');
  }
  if (response.status === 403 || response.status === 401) await failIfNotInstalled();
  if (response.status === 404 || response.status === 403 || response.status === 401) return null;
  if (!response.ok) {
    throw new AppError(statusToErrorCode(response.status), 'Confluence did not respond as expected.');
  }
  const page = (await response.json()) as PageResponse;
  return storageTextLength(page.body?.storage?.value ?? '');
}
