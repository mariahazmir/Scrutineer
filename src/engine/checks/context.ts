/**
 * Shared rules for the context checks (User Story 8, FR-073..FR-081): the counterparty value,
 * matching other requests by counterparty, "not done" resolutions and plain dates.
 * Pure: no I/O, no clock. "Today" comes from the snapshot.
 */
import { fieldText, normaliseName } from '../normalise';
import type { CheckEvaluation, IssueSnapshot, OtherRequest } from '../types';
import { NOT_DONE_RESOLUTIONS } from '../types';
import { COULD_NOT_VERIFY } from './text';

export const EMPTY_COUNTERPARTY: CheckEvaluation = {
  outcome: 'na',
  reason: 'The counterparty field is empty, so there is nothing to compare.',
};

/** The counterparty as written on the request, and its normalised form. */
export function counterpartyOf(snapshot: IssueSnapshot, fieldId: string) {
  const name = fieldText(snapshot.fields[fieldId]).trim();
  return { name, key: normaliseName(name) };
}

/** "Could not verify" for a context source that could not be read. */
export function unreadable(what: string): CheckEvaluation {
  return { outcome: 'flag', reason: `${COULD_NOT_VERIFY} ${what} could not be read.` };
}

/** Other requests with the same counterparty (normalised), newest first, never this one. */
export function sameCounterparty(
  snapshot: IssueSnapshot,
  others: readonly OtherRequest[],
  key: string,
): OtherRequest[] {
  return others
    .filter((r) => r.key !== snapshot.issueKey && normaliseName(r.counterparty) === key)
    .sort((a, b) => (a.createdOn < b.createdOn ? 1 : a.createdOn > b.createdOn ? -1 : a.key < b.key ? 1 : -1));
}

/** True when a resolution means the work did not happen (case-insensitive). */
export function isNotDone(
  resolution: string | null,
  list: readonly string[] = NOT_DONE_RESOLUTIONS,
): boolean {
  if (resolution === null) return false;
  const wanted = resolution.trim().toLowerCase();
  return list.some((r) => r.trim().toLowerCase() === wanted);
}

/**
 * True when finished work did not happen: its resolution is in the list or, for workflows that
 * close without a resolution, its done status is named like one ("Rejected", "Cancelled").
 */
export function endedNotDone(
  item: { resolution: string | null; statusName: string; statusCategory: string },
  list: readonly string[] = NOT_DONE_RESOLUTIONS,
): boolean {
  if (isNotDone(item.resolution, list)) return true;
  return item.statusCategory === 'done' && isNotDone(item.statusName, list);
}

/** How finished work ended: its resolution, else its status name. */
export function endedAs(item: { resolution: string | null; statusName: string }): string {
  return item.resolution ?? item.statusName;
}

/** "2026-12-09" minus n days, computed on the calendar date only. */
export function daysBefore(day: string, days: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1) - days * 86_400_000);
  return date.toISOString().slice(0, 10);
}

/** How a request ended up: its resolution, else its status. */
export function outcomeOf(r: OtherRequest): string {
  if (r.statusCategory !== 'done' && r.resolution === null) return `open (${r.statusName})`;
  const how = endedAs(r);
  return r.resolvedOn ? `${how} on ${r.resolvedOn}` : how;
}

/** How results say a request the reader may not see (FR-082, FR-083). */
export const ANOTHER_REQUEST = 'another request in this project';
