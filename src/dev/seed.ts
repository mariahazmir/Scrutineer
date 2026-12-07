/**
 * TEMPORARY dev-only web trigger (tasks.md T038). Saves Settings and applies the presets to
 * the dev site's request types with a hard-coded field map (docs/DEV.md "Dev-site facts").
 * Remove this file and its manifest entries in T063, once the admin page can do the same.
 *
 * Call it with: forge webtrigger  →  pick dev-seed  →  POST to the URL it prints.
 */
import { createStore } from '../adapters/store';
import { getPreset, resolvePresetFields, type FieldPlaceholder } from '../engine/presets';
import {
  DEFAULT_PLACEHOLDER_PATTERNS,
  type CheckConfig,
  type DefinitionOfReady,
  type PresetId,
  type Settings,
} from '../engine/types';

/** one-atlas-antp.atlassian.net, project CLSD (docs/DEV.md). */
export const DEV_SITE = {
  projectKey: 'CLSD',
  serviceDeskId: '10',
  /** "In Review By Legal" — there is no "Ready for review" status on this site. */
  readyStatusId: '10044',
  timeZone: 'Asia/Shanghai',
  fieldMap: {
    $contractValue: 'customfield_10840', // Contract value (number), created for the demo
    $counterparty: 'customfield_10169', // Party Name (existing)
    $reviewer: 'customfield_10842', // Legal reviewer (user picker), created for the demo
  } satisfies Record<FieldPlaceholder, string>,
  /** CLSD has no JSM approval step, so finance approval reads this select field (R4). */
  financeApprovalFieldId: 'customfield_10841',
  requestTypes: [
    { presetId: 'vendor', requestTypeId: '126', name: 'Request a contract review' },
    { presetId: 'nda', requestTypeId: '320', name: 'NDA' },
    { presetId: 'employment', requestTypeId: '321', name: 'Employment contract' },
  ] satisfies { presetId: PresetId; requestTypeId: string; name: string }[],
};

const SEEDED_BY = 'dev-seed';

export function seedDefinitions(at: string): DefinitionOfReady[] {
  return DEV_SITE.requestTypes.map(({ presetId, requestTypeId, name }) => {
    const preset = getPreset(presetId);
    if (!preset) throw new Error(`Unknown preset ${presetId}`);
    const { checks, missing } = resolvePresetFields(preset, DEV_SITE.fieldMap);
    if (missing.length > 0) throw new Error(`Unmapped placeholders: ${missing.join(', ')}`);
    return {
      requestTypeId,
      name,
      version: 1,
      checks: checks.map(useFinanceField),
      presetId,
      updatedAt: at,
      updatedBy: SEEDED_BY,
    };
  });
}

function useFinanceField(check: CheckConfig): CheckConfig {
  if (check.type !== 'approvalRecorded') return check;
  return {
    ...check,
    params: {
      ...check.params,
      source: 'field',
      fieldId: DEV_SITE.financeApprovalFieldId,
      approvedValues: ['Approved'],
    },
  };
}

interface WebTriggerRequest {
  method?: string;
}

/**
 * The web trigger is `static` (manifest outputs `seeded` and `use-post`): a `dynamic` trigger
 * makes the app lose Runs on Atlassian eligibility. The function only picks which output to send.
 */
export interface WebTriggerResponse {
  outputKey: 'seeded' | 'use-post';
}

export async function seedHandler(request: WebTriggerRequest): Promise<WebTriggerResponse> {
  if ((request.method ?? '').toUpperCase() !== 'POST') {
    return { outputKey: 'use-post' };
  }
  const store = createStore();
  const at = new Date().toISOString();

  const settings: Settings = {
    projectKey: DEV_SITE.projectKey,
    serviceDeskId: DEV_SITE.serviceDeskId,
    readyStatusId: DEV_SITE.readyStatusId,
    privacyMode: false,
    timeZone: DEV_SITE.timeZone,
    placeholderPatterns: [...DEFAULT_PLACEHOLDER_PATTERNS],
    updatedAt: at,
    updatedBy: SEEDED_BY,
  };
  await store.saveSettings(settings);

  const definitions = seedDefinitions(at);
  for (const definition of definitions) {
    const existing = await store.getDefinition(definition.requestTypeId);
    await store.saveDefinition({ ...definition, version: (existing?.version ?? 0) + 1 });
  }

  return { outputKey: 'seeded' };
}
