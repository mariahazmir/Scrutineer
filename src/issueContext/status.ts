/**
 * The readiness lozenge next to "Scrutineer Readiness" in the issue's right-hand column
 * (jira:issueContext dynamicProperties). It reads only the stored `scrutineer.readiness`
 * summary, so it is instant and runs no check. Jira asks again when the section is collapsed.
 * Kept short ("3 flags") because the collapsed row is narrow.
 */
import type { ReadinessSummary } from '../engine/types';
import { defaultPorts, type Ports } from '../service/ports';
import { READINESS_PROPERTY } from '../service/runCheck';

export interface IssueContextPayload {
  extension?: { issue?: { id?: string | number }; project?: { key?: string } };
}

type LozengeType = 'default' | 'inprogress' | 'moved' | 'new' | 'removed' | 'success';

export interface ContextStatus {
  status?: { type: 'lozenge'; value: { label: string; type: LozengeType } };
}

const lozenge = (label: string, type: LozengeType): ContextStatus => ({
  status: { type: 'lozenge', value: { label, type } },
});

/** Pure: the lozenge for a stored summary. `inProject` is false outside Scrutineer's project. */
export function statusFor(summary: ReadinessSummary | null, inProject: boolean): ContextStatus {
  if (!summary) return inProject ? lozenge('Not checked', 'default') : {};
  if (summary.state === 'ready') return lozenge('Ready for review', 'success');
  if (summary.state === 'attention') return lozenge(summary.flags === 1 ? '1 flag' : `${summary.flags} flags`, 'moved');
  return {};
}

function isSummary(value: unknown): value is ReadinessSummary {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return typeof v.state === 'string' && typeof v.flags === 'number';
}

export async function readinessStatus(
  payload: IssueContextPayload | undefined,
  ports: Ports = defaultPorts(),
): Promise<ContextStatus> {
  const issueId = payload?.extension?.issue?.id;
  if (issueId === undefined || !/^\d+$/.test(String(issueId))) return {};
  try {
    const settings = await ports.store.getSettings();
    if (!settings) return {};
    const inProject = payload?.extension?.project?.key === settings.projectKey;
    const stored = await ports.getIssueProperty(String(issueId), READINESS_PROPERTY, 'app');
    return statusFor(isSummary(stored) ? stored : null, inProject);
  } catch (error) {
    // No lozenge is better than a wrong one; the panel still shows the full result.
    console.error('Issue context status failed', error instanceof Error ? error.name : error);
    return {};
  }
}

/** Forge entry point. */
export function issueContextStatus(payload: IssueContextPayload) {
  return readinessStatus(payload);
}
