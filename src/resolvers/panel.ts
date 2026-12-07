/**
 * Panel resolvers (contracts/resolvers.md, `jira:issuePanel` → `readiness-panel`).
 * The issue always comes from the Forge context, never from the client.
 */
import Resolver from '@forge/resolver';
import type { HistoryResponse, PanelState, RunCheckResponse } from '../contracts/panel';
import { AppError } from '../errors';
import { defaultPorts, type Ports } from '../service/ports';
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
  const [{ requestTypeId }, result] = await Promise.all([
    ports.getRequest(issueId, 'user'),
    ports.store.getResult(issueId),
  ]);
  const definition = requestTypeId
    ? ((await ports.store.getDefinition(requestTypeId)) ?? null)
    : null;
  const definitionChanged =
    !!result &&
    result.overall !== 'not-a-request' &&
    (result.definitionVersion ?? null) !== (definition?.version ?? null);

  return {
    result: result ?? null,
    definition,
    definitionChanged,
    privacyMode: settings?.privacyMode ?? false,
    canOverride: false,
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
  return { result };
}

export async function getHistory(
  context: PanelContext,
  ports: Ports = defaultPorts(),
): Promise<HistoryResponse> {
  const { issueId } = issueFrom(context);
  // Confirm the user can see the issue before returning anything about it.
  await ports.getRequest(issueId, 'user');
  return { history: await ports.store.getHistory(issueId) };
}

const resolver = new Resolver();
type Req = { context: PanelContext };

resolver.define(
  'getPanelState',
  withEnvelope(({ context }: Req) => getPanelState(context)),
);
resolver.define(
  'runCheck',
  withEnvelope(({ context }: Req) => runPanelCheck(context)),
);
resolver.define(
  'getHistory',
  withEnvelope(({ context }: Req) => getHistory(context)),
);

export const handler = resolver.getDefinitions();
