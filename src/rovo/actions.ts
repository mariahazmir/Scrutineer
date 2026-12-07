/**
 * Rovo action handlers (contracts/rovo.md, T085/T086). Both are read-only: the check is run but
 * never saved (research R6), and every failure comes back as a plain `error` object the agent
 * can explain, never as a thrown error.
 *
 * Permissions (research R7, FR-064): Jira is asked as the user first. If that is not possible
 * inside a Rovo action, the issue is read as the app and the context user's BROWSE_PROJECTS
 * permission is checked explicitly. A hidden ticket and a missing one get the same answer.
 * The user always comes from the Forge context, never from LLM-extracted inputs.
 */
import type { As } from '../adapters/jira';
import type { RovoCheckOutput, RovoDefinitionOutput, RovoError } from '../contracts/rovo';
import type { DefinitionOfReady, Settings } from '../engine/types';
import { AppError } from '../errors';
import { rovoError, toDefinitionExplanation, toRovoOutput } from '../service/format';
import { defaultPorts, type Ports } from '../service/ports';
import { runCheck } from '../service/runCheck';

export interface ActionPayload {
  issueKey?: unknown;
  requestTypeName?: unknown;
  /** Set by Rovo when the agent is used from a Jira issue. */
  context?: { jira?: { issueKey?: unknown } };
}

export interface ActionContext {
  accountId?: string;
  principal?: { accountId?: string };
}

const ISSUE_KEY = /^[A-Z][A-Z0-9_]*-[1-9]\d*$/;

/** The issue key from the input, else the issue the agent was opened on. */
export function issueKeyFrom(payload: ActionPayload | undefined): string | null {
  const given = typeof payload?.issueKey === 'string' ? payload.issueKey.trim() : '';
  const fromContext = payload?.context?.jira?.issueKey;
  const raw = given || (typeof fromContext === 'string' ? fromContext : '');
  return raw === '' ? null : raw.toUpperCase();
}

function accountIdFrom(context: ActionContext | undefined): string | undefined {
  return context?.principal?.accountId ?? context?.accountId;
}

/** An issue the current user may see, and how to ask Jira about it; null when hidden or missing. */
interface Access {
  issueId: string;
  as: As;
}

const hiddenOrMissing = (error: unknown) =>
  error instanceof AppError &&
  (error.code === 'NOT_FOUND' || (error.code === 'FORBIDDEN' && error.status !== 401));

export async function openIssue(
  key: string,
  accountId: string | undefined,
  ports: Ports,
): Promise<Access | null> {
  // A malformed key cannot name an issue. Same answer as a missing one.
  if (!ISSUE_KEY.test(key)) return null;
  try {
    const issue = await ports.getIssue(key, [], 'user');
    return { issueId: issue.id, as: 'user' };
  } catch (error) {
    if (hiddenOrMissing(error)) return null;
    // Anything else (a 401, or no user token in this context): use the R7 fallback.
  }
  if (!accountId) return null;
  let issueId: string;
  try {
    issueId = (await ports.getIssue(key, [], 'app')).id;
  } catch (error) {
    if (hiddenOrMissing(error)) return null;
    throw error;
  }
  return (await ports.canBrowseIssue(accountId, issueId)) ? { issueId, as: 'app' } : null;
}

/** Jira's name for a request type, else the definition's name. */
async function requestTypeName(
  requestTypeId: string,
  settings: Settings,
  as: As,
  ports: Ports,
  definition?: DefinitionOfReady | null,
): Promise<string> {
  try {
    const types = await ports.listRequestTypes(settings.serviceDeskId, as);
    const found = types.find((t) => t.id === requestTypeId);
    if (found) return found.name;
  } catch {
    // Fall back to the definition's name below.
  }
  const def = definition === undefined ? await ports.store.getDefinition(requestTypeId) : definition;
  return def?.name ?? 'this request type';
}

/** Turns an unexpected failure into a plain error, logging nothing about the ticket. */
function unexpected(error: unknown): RovoError {
  if (error instanceof AppError && error.code === 'NOT_CONFIGURED') return rovoError('NOT_CONFIGURED');
  console.error('Rovo action failed', error instanceof AppError ? error.code : error);
  return rovoError('UNAVAILABLE');
}

// ---------------------------------------------------------------------------
// run-scrutineering-check
// ---------------------------------------------------------------------------

export async function runScrutineeringCheck(
  payload: ActionPayload | undefined,
  context: ActionContext | undefined,
  ports: Ports = defaultPorts(),
): Promise<RovoCheckOutput | RovoError> {
  try {
    const key = issueKeyFrom(payload);
    if (!key) return rovoError('MISSING_INPUT');
    const settings = await ports.store.getSettings();
    if (!settings) return rovoError('NOT_CONFIGURED');

    const accountId = accountIdFrom(context);
    const access = await openIssue(key, accountId, ports);
    if (!access) return rovoError('NOT_VISIBLE_OR_NOT_FOUND');

    const { requestTypeId } = await ports.getRequest(access.issueId, access.as);
    if (!requestTypeId) return rovoError('NOT_A_REQUEST');
    const definition = (await ports.store.getDefinition(requestTypeId)) ?? null;
    const typeName = await requestTypeName(requestTypeId, settings, access.as, ports, definition);
    if (!definition) return rovoError('NO_DEFINITION', { requestType: typeName });

    const { result } = await runCheck(
      {
        issueId: access.issueId,
        trigger: 'agent',
        ...(accountId ? { runBy: accountId } : {}),
        as: access.as,
        persist: false,
      },
      ports,
    );
    // The definition could change between the two reads; trust the run.
    if (result.overall === 'not-a-request') return rovoError('NOT_A_REQUEST');
    if (result.overall === 'no-definition') return rovoError('NO_DEFINITION', { requestType: typeName });

    const overriders = result.outcomes.flatMap((o) => (o.override ? [o.override.by] : []));
    const [saved, names] = await Promise.all([
      ports.store.getResult(result.issueId),
      overriders.length > 0
        ? ports.getDisplayNames(overriders, access.as).catch(() => ({}))
        : Promise.resolve({}),
    ]);
    return toRovoOutput(result, {
      requestType: typeName,
      lastSavedResultAt: saved?.runAt ?? null,
      names,
    });
  } catch (error) {
    return unexpected(error);
  }
}

// ---------------------------------------------------------------------------
// explain-definition-of-ready
// ---------------------------------------------------------------------------

interface NamedType {
  id: string;
  /** Jira's name, then the definition's name if different. */
  names: string[];
}

const normalise = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Request types matching a name: an exact match wins, then prefix matches, then "contains".
 * Matches either Jira's name or the definition's name, ignoring case.
 */
export function matchRequestTypes(query: string, types: readonly NamedType[]): NamedType[] {
  const q = normalise(query);
  if (q === '') return [];
  const by = (test: (name: string) => boolean) =>
    types.filter((t) => t.names.some((n) => test(normalise(n))));
  for (const test of [(n: string) => n === q, (n: string) => n.startsWith(q), (n: string) => n.includes(q)]) {
    const found = by(test);
    if (found.length > 0) return found;
  }
  return [];
}

/** Jira first; as the app when the user's call is not possible here (names only, no ticket data). */
async function listTypes(settings: Settings, ports: Ports) {
  try {
    return await ports.listRequestTypes(settings.serviceDeskId, 'user');
  } catch {
    return ports.listRequestTypes(settings.serviceDeskId, 'app');
  }
}

export async function explainDefinitionOfReady(
  payload: ActionPayload | undefined,
  context: ActionContext | undefined,
  ports: Ports = defaultPorts(),
): Promise<RovoDefinitionOutput | RovoError> {
  try {
    const settings = await ports.store.getSettings();
    if (!settings) return rovoError('NOT_CONFIGURED');

    const name = typeof payload?.requestTypeName === 'string' ? payload.requestTypeName.trim() : '';
    if (name !== '') return await explainByName(name, settings, ports);

    const key = issueKeyFrom(payload);
    if (!key) {
      return rovoError('MISSING_INPUT', {
        message: 'Say which request or request type you mean, for example "What does ready mean for an NDA?"',
      });
    }
    const access = await openIssue(key, accountIdFrom(context), ports);
    if (!access) return rovoError('NOT_VISIBLE_OR_NOT_FOUND');
    const { requestTypeId } = await ports.getRequest(access.issueId, access.as);
    if (!requestTypeId) return rovoError('NOT_A_REQUEST');
    const definition = (await ports.store.getDefinition(requestTypeId)) ?? null;
    const typeName = await requestTypeName(requestTypeId, settings, access.as, ports, definition);
    if (!definition) return rovoError('NO_DEFINITION', { requestType: typeName });
    return toDefinitionExplanation(definition, typeName);
  } catch (error) {
    return unexpected(error);
  }
}

async function explainByName(
  name: string,
  settings: Settings,
  ports: Ports,
): Promise<RovoDefinitionOutput | RovoError> {
  const [types, ids] = await Promise.all([listTypes(settings, ports), ports.store.listDefinitionIds()]);
  const definitions = new Map<string, DefinitionOfReady>();
  for (const def of await Promise.all(ids.map((id) => ports.store.getDefinition(id)))) {
    if (def) definitions.set(def.requestTypeId, def);
  }
  const named: NamedType[] = types.map((t) => {
    const defName = definitions.get(t.id)?.name;
    return { id: t.id, names: defName && defName !== t.name ? [t.name, defName] : [t.name] };
  });
  const matches = matchRequestTypes(name, named);
  const label = (t: NamedType) => t.names[0] as string;

  if (matches.length === 0) {
    const withDefinitions = named.filter((t) => definitions.has(t.id)).map(label);
    return rovoError('NO_MATCH', {
      message: `No request type matches "${name}".`,
      ...(withDefinitions.length > 0 ? { candidates: withDefinitions } : {}),
    });
  }
  if (matches.length > 1) {
    return rovoError('SEVERAL_MATCHES', {
      message: `Several request types match "${name}". Which one do you mean?`,
      candidates: matches.map(label),
    });
  }
  const match = matches[0] as NamedType;
  const definition = definitions.get(match.id);
  if (!definition) return rovoError('NO_DEFINITION', { requestType: label(match) });
  return toDefinitionExplanation(definition, label(match));
}
