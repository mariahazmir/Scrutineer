/**
 * Automatic check at handoff (US4, contracts/resolvers.md "Trigger", research R5).
 * The manifest subscribes to `avi:jira:updated:issue` with `ignoreSelf`, so Scrutineer's own
 * comment and property writes do not trigger it again. Filtering happens here, in code.
 */
import type { Settings } from '../engine/types';
import { isAppError } from '../errors';
import { formatInternalComment } from '../service/format';
import { defaultPorts, type Ports } from '../service/ports';
import { runCheck } from '../service/runCheck';

export interface ChangelogItem {
  field?: string;
  fieldId?: string;
  to?: string | number | null;
}

export interface IssueUpdatedEvent {
  issue?: { id?: string | number; key?: string; fields?: { project?: { key?: string } } };
  changelog?: { items?: ChangelogItem[] };
}

/** The issue's project key, from the event or, failing that, from its key ("CLSD-6"). */
function projectKeyOf(event: IssueUpdatedEvent): string | null {
  const fromFields = event.issue?.fields?.project?.key;
  if (fromFields) return fromFields;
  const key = event.issue?.key ?? '';
  const dash = key.lastIndexOf('-');
  return dash > 0 ? key.slice(0, dash) : null;
}

/**
 * True only when this update moved the issue into the configured ready status, in the
 * configured project. Every other update (other fields, other statuses, other projects, or no
 * ready status set) is ignored.
 */
export function shouldRun(
  event: IssueUpdatedEvent,
  settings: Settings | null | undefined,
): boolean {
  if (!settings || !settings.readyStatusId) return false;
  const issueId = event.issue?.id;
  if (issueId === undefined || !/^\d+$/.test(String(issueId))) return false;
  if (projectKeyOf(event) !== settings.projectKey) return false;
  return (event.changelog?.items ?? []).some(
    (item) =>
      (item.fieldId === 'status' || item.field === 'status') &&
      item.to !== undefined &&
      item.to !== null &&
      String(item.to) === settings.readyStatusId,
  );
}

export type TriggerOutcome =
  { ran: false } | { ran: true; overall: string; commented: boolean; saved: boolean };

/**
 * Run the check as the app (trigger "auto"), store it, and post one internal comment when it
 * needs attention. Never throws: a failed automatic run is logged, and the manual run in the
 * panel still works (FR-008: the check never blocks the transition).
 */
export async function handleIssueUpdated(
  event: IssueUpdatedEvent,
  ports: Ports = defaultPorts(),
): Promise<TriggerOutcome> {
  try {
    const settings = await ports.store.getSettings();
    if (!shouldRun(event, settings)) return { ran: false };
    const issueId = String(event.issue?.id);

    const { result, saved } = await runCheck(
      { issueId, trigger: 'auto', as: 'app', persist: true },
      ports,
    );
    // A newer run already won (saved = false): do not comment about an outdated result.
    const commented = saved && result.overall === 'attention';
    if (commented) await ports.addInternalComment(issueId, formatInternalComment(result), 'app');
    console.log(
      `Scrutineer auto check on ${result.issueKey || issueId}: ${result.overall}` +
        ` (${result.flagCount} flags)${commented ? ', internal comment posted' : ''}`,
    );
    return { ran: true, overall: result.overall, commented, saved };
  } catch (error) {
    const detail = isAppError(error) ? `${error.code}: ${error.message}` : error;
    console.error('Scrutineer automatic check failed', detail);
    return { ran: false };
  }
}

/** Forge trigger entry point (manifest `on-issue-updated`). */
export async function handler(event: IssueUpdatedEvent): Promise<void> {
  await handleIssueUpdated(event);
}
