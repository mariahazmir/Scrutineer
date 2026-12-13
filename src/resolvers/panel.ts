/**
 * Panel resolvers (contracts/resolvers.md, `jira:issuePanel` → `readiness-panel`).
 * The issue always comes from the Forge context, never from the client.
 */
import Resolver from '@forge/resolver';
import type { HistoryResponse, PanelState, RunCheckResponse } from '../contracts/panel';
import { AppError } from '../errors';
import { AGENT_PERMISSION, removeOverride, setOverride } from '../service/overrides';
import { defaultPorts, type Ports } from '../service/ports';
import { forViewer } from '../service/redact';
import { runCheck } from '../service/runCheck';
import { withEnvelope } from './envelope';

export type { PanelState };

export interface PanelContext {
  accountId?: string;
  extension?: { issue?: { id?: string | number; key?: string } };
}

export function issueFrom(context: PanelContext): { issueId: string; issueKey: string } {
  const issue = context.extension?.issue;
  const issueId = issue?.id === undefined ? '' : String(issue.id);
  if (!/^\d+$/.test(issueId)) throw new AppError('NOT_FOUND', 'This panel is not on an issue.');
  return { issueId, issueKey: issue?.key ?? '' };
}

export async function getPanelState(
  context: PanelContext,
  ports: Ports = defaultPorts(),
): Promise<PanelState> {
  const { issueId } = issueFrom(context);
  const settings = await ports.store.getSettings();
  // Reading the request as the user also confirms they can see the issue.
  const [{ requestTypeId }, stored] = await Promise.all([
    ports.getRequest(issueId, 'user'),
    ports.store.getResult(issueId),
  ]);
  const [result] = stored ? await forViewer([stored], (keys) => ports.visibleIssueKeys(keys, 'user')) : [];
  const definition = requestTypeId
    ? ((await ports.store.getDefinition(requestTypeId)) ?? null)
    : null;
  // Only agents see the Override buttons. A failed lookup just hides them (the write re-checks).
  const canOverride =
    !!settings && requestTypeId !== null
      ? await ports.hasProjectPermission(settings.projectKey, AGENT_PERMISSION).catch(() => false)
      : false;
  const definitionChanged =
    !!result &&
    result.overall !== 'not-a-request' &&
    (result.definitionVersion ?? null) !== (definition?.version ?? null);

  return {
    result: result ?? null,
    definition,
    definitionChanged,
    privacyMode: settings?.privacyMode ?? false,
    canOverride,
    configured: !!settings,
    isRequest: requestTypeId !== null,
  };
}

export async function runPanelCheck(
  context: PanelContext,
  ports: Ports = defaultPorts(),
): Promise<RunCheckResponse> {
  const { issueId } = issueFrom(context);
  const { result } = await runCheck(
    {
      issueId,
      trigger: 'manual',
      ...(context.accountId ? { runBy: context.accountId } : {}),
      as: 'user',
      persist: true,
    },
    ports,
  );
  const [shown] = await forViewer([result], (keys) => ports.visibleIssueKeys(keys, 'user'));
  return { result: shown ?? result };
}

export interface SetOverridePayload {
  checkId?: unknown;
  note?: unknown;
}

function requireAccount(context: PanelContext): string {
  if (!context.accountId) throw new AppError('FORBIDDEN', 'Sign in to Jira to change overrides.');
  return context.accountId;
}

function checkIdFrom(payload: { checkId?: unknown } | undefined): string {
  const checkId = payload?.checkId;
  if (typeof checkId !== 'string' || checkId === '') {
    throw new AppError('VALIDATION', 'Choose which check to change.');
  }
  return checkId;
}

/**
 * Override a flag with a note, then re-run the full check (trigger manual) so the saved result
 * reflects current data plus the override (contracts/resolvers.md, FR-031/032).
 */
export async function setPanelOverride(
  context: PanelContext,
  payload: SetOverridePayload | undefined,
  ports: Ports = defaultPorts(),
): Promise<RunCheckResponse> {
  const { issueId } = issueFrom(context);
  const by = requireAccount(context);
  const note = typeof payload?.note === 'string' ? payload.note : '';
  await setOverride({ issueId, checkId: checkIdFrom(payload), note, by }, ports);
  return runPanelCheck(context, ports);
}

/** Remove an override (recorded in its log, FR-033), then re-run the check. */
export async function removePanelOverride(
  context: PanelContext,
  payload: { checkId?: unknown } | undefined,
  ports: Ports = defaultPorts(),
): Promise<RunCheckResponse> {
  const { issueId } = issueFrom(context);
  const by = requireAccount(context);
  await removeOverride({ issueId, checkId: checkIdFrom(payload), by }, ports);
  return runPanelCheck(context, ports);
}

export async function getHistory(
  context: PanelContext,
  ports: Ports = defaultPorts(),
): Promise<HistoryResponse> {
  const { issueId } = issueFrom(context);
  // Confirm the user can see the issue before returning anything about it.
  await ports.getRequest(issueId, 'user');
  const history = await ports.store.getHistory(issueId);
  return { history: await forViewer(history, (keys) => ports.visibleIssueKeys(keys, 'user')) };
}

const resolver = new Resolver();
type Req = { context: PanelContext };
type OverrideReq = { context: PanelContext; payload?: SetOverridePayload };

resolver.define(
  'getPanelState',
  withEnvelope(({ context }: Req) => getPanelState(context)),
);
resolver.define(
  'runCheck',
  withEnvelope(({ context }: Req) => runPanelCheck(context)),
);
resolver.define(
  'setOverride',
  withEnvelope(({ context, payload }: OverrideReq) => setPanelOverride(context, payload)),
);
resolver.define(
  'removeOverride',
  withEnvelope(({ context, payload }: OverrideReq) => removePanelOverride(context, payload)),
);
resolver.define(
  'getHistory',
  withEnvelope(({ context }: Req) => getHistory(context)),
);

export const handler = resolver.getDefinitions();
