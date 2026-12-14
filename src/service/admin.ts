/**
 * Admin page logic (contracts/resolvers.md "Admin resolver", T058). Every call checks the
 * ADMINISTER global permission as the current user first (FR-050): the adminPage module limits
 * who sees the page, but resolvers can be invoked directly.
 */
import { hasGlobalPermission, listFields, listProjectStatuses } from '../adapters/jira';
import { listRequestTypes, listServiceDesks } from '../adapters/jsm';
import { createStore, type Store } from '../adapters/store';
import type {
  AdminState,
  ApplyPresetPayload,
  DefinitionResponse,
  InsightsResponse,
  PresetSummary,
  SettingsPayload,
} from '../contracts/admin';
import {
  applyPreset as buildPreset,
  FIELD_PLACEHOLDERS,
  PRESETS,
  resolvePresetFields,
} from '../engine/presets';
import {
  DEFAULT_PLACEHOLDER_PATTERNS,
  type DefinitionOfReady,
  type PresetId,
  type Settings,
} from '../engine/types';
import { validateDefinition, validateSettings } from '../engine/validate';
import { AppError, type ValidationDetail } from '../errors';
import { INSIGHT_DAYS, INSIGHT_SLOTS, sumBuckets, windowFor } from './insights';
import { todayIn } from './time';

export const ADMIN_PERMISSION = 'ADMINISTER';

export const ADMIN_MESSAGES = {
  notAdmin: 'Only Jira administrators can change Scrutineer settings.',
  notConfigured: 'Choose the legal service project in Settings first.',
  invalid: 'Some fields need fixing before this can be saved.',
  badRequestType: 'Choose a request type.',
} as const;

export interface AdminPorts {
  store: Store;
  hasGlobalPermission(permission: string): Promise<boolean>;
  listServiceDesks(): Promise<{ id: string; projectKey: string; projectName: string }[]>;
  listProjectStatuses(projectKey: string): Promise<{ id: string; name: string }[]>;
  listRequestTypes(serviceDeskId: string): Promise<{ id: string; name: string }[]>;
  listFields(): Promise<{ id: string; name: string; type: string }[]>;
  now(): Date;
}

export function defaultAdminPorts(): AdminPorts {
  return {
    store: createStore(),
    hasGlobalPermission,
    listServiceDesks: () => listServiceDesks('user'),
    listProjectStatuses: (key) => listProjectStatuses(key, 'user'),
    listRequestTypes: (id) => listRequestTypes(id, 'user'),
    listFields: () => listFields('user'),
    now: () => new Date(),
  };
}

export async function requireAdmin(ports: AdminPorts): Promise<void> {
  if (!(await ports.hasGlobalPermission(ADMIN_PERMISSION))) {
    throw new AppError('FORBIDDEN', ADMIN_MESSAGES.notAdmin);
  }
}

function invalid(details: ValidationDetail[]): AppError {
  return new AppError('VALIDATION', details[0]?.message ?? ADMIN_MESSAGES.invalid, details);
}

async function requireSettings(ports: AdminPorts): Promise<Settings> {
  const settings = await ports.store.getSettings();
  if (!settings) throw new AppError('NOT_CONFIGURED', ADMIN_MESSAGES.notConfigured);
  return settings;
}

function requestTypeIdFrom(value: unknown): string {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    throw invalid([{ field: 'requestTypeId', message: ADMIN_MESSAGES.badRequestType }]);
  }
  return value;
}

/** A known IANA zone, checked with Intl (the engine has no clock or locale data of its own). */
export function isTimeZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------

export async function getAdminState(ports: AdminPorts): Promise<AdminState> {
  await requireAdmin(ports);
  const [settings, desks] = await Promise.all([
    ports.store.getSettings(),
    ports.listServiceDesks(),
  ]);
  const projects = desks.map((d) => ({ key: d.projectKey, name: d.projectName }));
  if (!settings) return { settings: null, projects, requestTypes: [], statuses: [] };

  const [types, statuses] = await Promise.all([
    ports.listRequestTypes(settings.serviceDeskId),
    ports.listProjectStatuses(settings.projectKey),
  ]);
  const requestTypes = await Promise.all(
    types.map(async (t) => {
      const def = await ports.store.getDefinition(t.id);
      return {
        id: t.id,
        name: t.name,
        definition: def
          ? {
              version: def.version,
              checkCount: def.checks.length,
              enabledCount: def.checks.filter((c) => c.enabled).length,
            }
          : null,
      };
    }),
  );
  return { settings, projects, requestTypes, statuses };
}

export async function saveSettings(
  payload: SettingsPayload | undefined,
  by: string,
  ports: AdminPorts,
): Promise<{ settings: Settings }> {
  await requireAdmin(ports);
  const existing = await ports.store.getSettings();
  const input = payload ?? {};
  const merged = {
    projectKey: input.projectKey ?? existing?.projectKey,
    readyStatusId: input.readyStatusId ?? existing?.readyStatusId ?? '',
    privacyMode: input.privacyMode ?? existing?.privacyMode ?? false,
    timeZone: input.timeZone ?? existing?.timeZone ?? 'UTC',
    placeholderPatterns: input.placeholderPatterns ??
      existing?.placeholderPatterns ?? [...DEFAULT_PLACEHOLDER_PATTERNS],
  };

  const details = validateSettings(merged);
  if (details.length > 0) throw invalid(details);
  const projectKey = merged.projectKey as string;

  if (!isTimeZone(merged.timeZone)) {
    throw invalid([{ field: 'timeZone', message: 'Choose a time zone from the list.' }]);
  }
  const desk = (await ports.listServiceDesks()).find((d) => d.projectKey === projectKey);
  if (!desk) {
    throw invalid([
      { field: 'projectKey', message: 'Choose a Jira Service Management project you can see.' },
    ]);
  }
  // Changing project clears a status that belonged to the old project's workflow.
  let readyStatusId = merged.readyStatusId;
  if (existing && existing.projectKey !== projectKey && input.readyStatusId === undefined) {
    readyStatusId = '';
  }
  if (readyStatusId !== '') {
    const statuses = await ports.listProjectStatuses(projectKey);
    if (!statuses.some((s) => s.id === readyStatusId)) {
      throw invalid([
        { field: 'readyStatusId', message: "Choose a status from this project's workflow." },
      ]);
    }
  }

  const settings: Settings = {
    projectKey,
    serviceDeskId: desk.id,
    readyStatusId,
    privacyMode: merged.privacyMode,
    timeZone: merged.timeZone,
    placeholderPatterns: (merged.placeholderPatterns as string[]).map((p) => p),
    updatedAt: ports.now().toISOString(),
    updatedBy: by,
  };
  await ports.store.saveSettings(settings);
  return { settings };
}

export async function getDefinition(
  payload: { requestTypeId?: unknown } | undefined,
  ports: AdminPorts,
): Promise<DefinitionResponse> {
  await requireAdmin(ports);
  const requestTypeId = requestTypeIdFrom(payload?.requestTypeId);
  const [definition, fields] = await Promise.all([
    ports.store.getDefinition(requestTypeId),
    ports.listFields(),
  ]);
  return { definition: definition ?? null, fields };
}

/** The request type, if it belongs to the configured service desk. */
async function requireRequestType(
  requestTypeId: string,
  settings: Settings,
  ports: AdminPorts,
): Promise<{ id: string; name: string }> {
  const type = (await ports.listRequestTypes(settings.serviceDeskId)).find(
    (t) => t.id === requestTypeId,
  );
  if (!type) {
    throw invalid([
      {
        field: 'requestTypeId',
        message: `This request type is not in the ${settings.projectKey} service project.`,
      },
    ]);
  }
  return type;
}

async function store(
  draft: Omit<DefinitionOfReady, 'version' | 'updatedAt' | 'updatedBy'>,
  by: string,
  ports: AdminPorts,
): Promise<DefinitionOfReady> {
  const existing = await ports.store.getDefinition(draft.requestTypeId);
  const definition: DefinitionOfReady = {
    requestTypeId: draft.requestTypeId,
    name: draft.name.trim(),
    version: (existing?.version ?? 0) + 1,
    checks: draft.checks,
    ...(draft.presetId ? { presetId: draft.presetId } : {}),
    updatedAt: ports.now().toISOString(),
    updatedBy: by,
  };
  await ports.store.saveDefinition(definition);
  return definition;
}

const PRESET_IDS = new Set<string>(PRESETS.map((p) => p.id));

export async function saveDefinition(
  payload: { definition?: unknown } | undefined,
  by: string,
  ports: AdminPorts,
): Promise<{ definition: DefinitionOfReady }> {
  await requireAdmin(ports);
  const settings = await requireSettings(ports);
  const details = validateDefinition(payload?.definition);
  if (details.length > 0) throw invalid(details);
  const draft = payload?.definition as DefinitionOfReady;
  await requireRequestType(draft.requestTypeId, settings, ports);
  const presetId =
    typeof draft.presetId === 'string' && PRESET_IDS.has(draft.presetId)
      ? (draft.presetId as PresetId)
      : undefined;
  const definition = await store(
    {
      requestTypeId: draft.requestTypeId,
      name: draft.name,
      checks: draft.checks,
      ...(presetId ? { presetId } : {}),
    },
    by,
    ports,
  );
  return { definition };
}

export async function deleteDefinition(
  payload: { requestTypeId?: unknown } | undefined,
  ports: AdminPorts,
): Promise<Record<string, never>> {
  await requireAdmin(ports);
  await ports.store.deleteDefinition(requestTypeIdFrom(payload?.requestTypeId));
  return {};
}

export async function listPresets(ports: AdminPorts): Promise<{ presets: PresetSummary[] }> {
  await requireAdmin(ports);
  return {
    presets: PRESETS.map((preset) => {
      const text = JSON.stringify(preset.checks);
      const required = new Set<string>(resolvePresetFields(preset, {}).missing);
      return {
        id: preset.id,
        name: preset.name,
        checks: preset.checks,
        placeholders: FIELD_PLACEHOLDERS.filter((p) => text.includes(`"${p}"`)).map((name) => ({
          name,
          required: required.has(name),
        })),
      };
    }),
  };
}

const NDA_NAME = /\bnda\b|non-?disclosure/i;

/**
 * The request type the vendor preset's earlier-NDA check looks for (FR-089): one set up with the
 * NDA preset, else one whose name says NDA. None found: the check is left out of the definition.
 */
async function findNdaRequestType(
  vendorTypeId: string,
  settings: Settings,
  ports: AdminPorts,
): Promise<{ id: string; name: string } | undefined> {
  const types = (await ports.listRequestTypes(settings.serviceDeskId)).filter((t) => t.id !== vendorTypeId);
  const definitions = await Promise.all(types.map((t) => ports.store.getDefinition(t.id)));
  const byPreset = types.find((_t, i) => definitions[i]?.presetId === 'nda');
  return byPreset ?? types.find((t) => NDA_NAME.test(t.name));
}

/** Build a definition from a preset and save it, replacing any existing one (version + 1). */
export async function applyPreset(
  payload: Partial<ApplyPresetPayload> | undefined,
  by: string,
  ports: AdminPorts,
): Promise<{ definition: DefinitionOfReady }> {
  await requireAdmin(ports);
  const settings = await requireSettings(ports);
  const requestTypeId = requestTypeIdFrom(payload?.requestTypeId);
  const type = await requireRequestType(requestTypeId, settings, ports);
  const fieldMap =
    payload?.fieldMap && typeof payload.fieldMap === 'object' ? payload.fieldMap : {};
  const presetId = String(payload?.presetId ?? '');
  const nda = presetId === 'vendor' ? await findNdaRequestType(requestTypeId, settings, ports) : undefined;
  const built = buildPreset({
    presetId,
    requestTypeId,
    name: type.name,
    fieldMap,
    requestTypes: nda ? { $ndaRequestType: nda.id } : {},
    at: ports.now().toISOString(),
    by,
  });
  if (!built.definition) throw invalid(built.details);
  // Reasons name the request type as the site calls it.
  for (const check of built.definition.checks) {
    if (check.type === 'priorRequest' && nda && check.params.requestTypeId === nda.id) {
      check.params.requestTypeName = nda.name;
    }
  }
  const details = validateDefinition(built.definition);
  if (details.length > 0) throw invalid(details);
  const definition = await store(built.definition, by, ports);
  return { definition };
}

// ---------------------------------------------------------------------------
// Insights (US7, stretch)
// ---------------------------------------------------------------------------

export async function getInsights(ports: AdminPorts): Promise<InsightsResponse> {
  await requireAdmin(ports);
  const settings = await requireSettings(ports);
  const today = todayIn(ports.now(), settings.timeZone);
  const slots = Array.from({ length: INSIGHT_SLOTS }, (_, slot) => slot);
  const [buckets, types] = await Promise.all([
    Promise.all(slots.map((slot) => ports.store.getInsightBucket(slot))),
    ports.listRequestTypes(settings.serviceDeskId).catch(() => []),
  ]);
  const totals = sumBuckets(buckets, today);

  // A request type removed from Jira keeps its counts under its definition's name, or its ID.
  const names = new Map(types.map((t) => [t.id, t.name]));
  const unknown = [
    ...new Set([...Object.keys(totals.types), ...totals.checks.map((c) => c.requestTypeId)]),
  ].filter((id) => !names.has(id));
  for (const id of unknown) {
    const def = await ports.store.getDefinition(id).catch(() => undefined);
    names.set(id, def?.name ?? `Request type ${id}`);
  }
  const nameOf = (id: string) => names.get(id) ?? `Request type ${id}`;

  const byRequestType = Object.entries(totals.types)
    .map(([id, t]) => ({
      id,
      name: nameOf(id),
      runs: t.runs,
      flagged: t.flagged,
      firstChecks: t.firstChecks ?? 0,
      readyFirstTime: t.readyFirstTime ?? 0,
      caughtFirstTime: Math.max(0, (t.firstChecks ?? 0) - (t.readyFirstTime ?? 0)),
    }))
    .sort((a, b) => b.runs - a.runs || a.name.localeCompare(b.name));
  const byCheck = totals.checks
    .map((c) => ({ ...c, requestTypeName: nameOf(c.requestTypeId) }))
    .sort(
      (a, b) =>
        b.flags - a.flags ||
        a.requestTypeName.localeCompare(b.requestTypeName) ||
        a.title.localeCompare(b.title),
    );
  const caughtAtFirstCheck = byRequestType.reduce(
    (sum, t) => ({ caught: sum.caught + t.caughtFirstTime, firstChecks: sum.firstChecks + t.firstChecks }),
    { caught: 0, firstChecks: 0 },
  );
  return { days: INSIGHT_DAYS, ...windowFor(today), caughtAtFirstCheck, byRequestType, byCheck };
}
