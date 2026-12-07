/**
 * Set and remove overrides (US2, data-model.md Override). Only service desk agents may do
 * either (FR-030), a note is required (US2 scenario 4) and every change is appended to the
 * override's log (FR-033). The caller re-runs the check afterwards so the saved result shows it.
 */
import type { CheckConfig, Override } from '../engine/types';
import { OVERRIDE_NOTE_MAX } from '../engine/types';
import { AppError } from '../errors';
import { defaultPorts, type Ports } from './ports';
import { NOT_CONFIGURED_MESSAGE } from './runCheck';

export const AGENT_PERMISSION = 'SERVICEDESK_AGENT';

export const MESSAGES = {
  noteRequired: 'A note is required. Say why this flag can be overridden.',
  noteTooLong: `The note can be at most ${OVERRIDE_NOTE_MAX} characters.`,
  notAgent: 'Only service desk agents can override or restore a check.',
  unknownCheck: 'This check is not part of the definition of ready for this request.',
  noOverride: 'There is no active override on this check.',
} as const;

const CHECK_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;

export interface SetOverrideArgs {
  issueId: string;
  checkId: string;
  note: string;
  /** accountId of the agent. */
  by: string;
}

export interface RemoveOverrideArgs {
  issueId: string;
  checkId: string;
  by: string;
}

/** Trims the note and checks its length; throws VALIDATION with a `note` detail. */
export function validateNote(checkId: string, note: unknown): string {
  const trimmed = typeof note === 'string' ? note.trim() : '';
  if (trimmed === '') {
    throw new AppError('VALIDATION', MESSAGES.noteRequired, [
      { checkId, field: 'note', message: MESSAGES.noteRequired },
    ]);
  }
  if (trimmed.length > OVERRIDE_NOTE_MAX) {
    throw new AppError('VALIDATION', MESSAGES.noteTooLong, [
      { checkId, field: 'note', message: MESSAGES.noteTooLong },
    ]);
  }
  return trimmed;
}

export async function setOverride(
  args: SetOverrideArgs,
  ports: Ports = defaultPorts(),
): Promise<Override> {
  const note = validateNote(args.checkId, args.note);
  await requireAgentOnCheck(args.issueId, args.checkId, ports);

  const at = ports.now().toISOString();
  const existing = await ports.store.getOverride(args.issueId, args.checkId);
  const override: Override = {
    issueId: args.issueId,
    checkId: args.checkId,
    active: true,
    by: args.by,
    at,
    note,
    log: [...(existing?.log ?? []), { action: 'set', by: args.by, at, note }],
  };
  await ports.store.putOverride(override);
  return override;
}

export async function removeOverride(
  args: RemoveOverrideArgs,
  ports: Ports = defaultPorts(),
): Promise<Override> {
  await requireAgentOnCheck(args.issueId, args.checkId, ports, { allowRemovedCheck: true });

  const existing = await ports.store.getOverride(args.issueId, args.checkId);
  if (!existing?.active) throw new AppError('NOT_FOUND', MESSAGES.noOverride);

  const at = ports.now().toISOString();
  const override: Override = {
    ...existing,
    active: false,
    removedBy: args.by,
    removedAt: at,
    log: [...existing.log, { action: 'removed', by: args.by, at }],
  };
  await ports.store.putOverride(override);
  return override;
}

/**
 * Settings must exist, the caller must be an agent in the legal project, must be able to see
 * the request (read as the user), and the check must be in its current definition. Removing is
 * allowed for a check that has since left the definition, so stale overrides can be cleared.
 */
async function requireAgentOnCheck(
  issueId: string,
  checkId: string,
  ports: Ports,
  options: { allowRemovedCheck?: boolean } = {},
): Promise<CheckConfig | null> {
  if (!CHECK_ID.test(checkId)) throw new AppError('VALIDATION', MESSAGES.unknownCheck);

  const settings = await ports.store.getSettings();
  if (!settings) throw new AppError('NOT_CONFIGURED', NOT_CONFIGURED_MESSAGE);

  const isAgent = await ports.hasProjectPermission(settings.projectKey, AGENT_PERMISSION);
  if (!isAgent) throw new AppError('FORBIDDEN', MESSAGES.notAgent);

  const { requestTypeId } = await ports.getRequest(issueId, 'user');
  const definition = requestTypeId ? await ports.store.getDefinition(requestTypeId) : undefined;
  const check = definition?.checks.find((c) => c.id === checkId && c.enabled) ?? null;
  if (!check && !options.allowRemovedCheck) {
    throw new AppError('NOT_FOUND', MESSAGES.unknownCheck);
  }
  return check;
}
