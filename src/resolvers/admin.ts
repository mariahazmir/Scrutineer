/**
 * Admin resolvers (contracts/resolvers.md, `jira:adminPage` → `scrutineer-settings`). The
 * service checks ADMINISTER on every call; this file only unpacks requests.
 */
import Resolver from '@forge/resolver';
import type { ApplyPresetPayload, SettingsPayload } from '../contracts/admin';
import { AppError } from '../errors';
import {
  applyPreset,
  defaultAdminPorts,
  deleteDefinition,
  getAdminState,
  getDefinition,
  getInsights,
  listPresets,
  saveDefinition,
  saveSettings,
} from '../service/admin';
import { withEnvelope } from './envelope';

interface AdminContext {
  accountId?: string;
}

type Req<P = unknown> = { context: AdminContext; payload?: P };

function accountFrom(context: AdminContext): string {
  if (!context.accountId) throw new AppError('FORBIDDEN', 'Sign in to Jira to change settings.');
  return context.accountId;
}

const resolver = new Resolver();

resolver.define(
  'getAdminState',
  withEnvelope(() => getAdminState(defaultAdminPorts())),
);
resolver.define(
  'saveSettings',
  withEnvelope(({ context, payload }: Req<SettingsPayload>) =>
    saveSettings(payload, accountFrom(context), defaultAdminPorts()),
  ),
);
resolver.define(
  'getDefinition',
  withEnvelope(({ payload }: Req<{ requestTypeId?: unknown }>) =>
    getDefinition(payload, defaultAdminPorts()),
  ),
);
resolver.define(
  'saveDefinition',
  withEnvelope(({ context, payload }: Req<{ definition?: unknown }>) =>
    saveDefinition(payload, accountFrom(context), defaultAdminPorts()),
  ),
);
resolver.define(
  'deleteDefinition',
  withEnvelope(({ payload }: Req<{ requestTypeId?: unknown }>) =>
    deleteDefinition(payload, defaultAdminPorts()),
  ),
);
resolver.define(
  'listPresets',
  withEnvelope(() => listPresets(defaultAdminPorts())),
);
resolver.define(
  'applyPreset',
  withEnvelope(({ context, payload }: Req<Partial<ApplyPresetPayload>>) =>
    applyPreset(payload, accountFrom(context), defaultAdminPorts()),
  ),
);

resolver.define(
  'getInsights',
  withEnvelope(() => getInsights(defaultAdminPorts())),
);

export const handler = resolver.getDefinitions();
