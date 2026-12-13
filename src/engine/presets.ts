/**
 * Preset definitions of ready (FR-054): NDA, Vendor contract review, Employment contract and
 * Policy review. Field IDs are placeholders (`$contractValue`, `$counterparty`, `$reviewer`)
 * that the admin maps to the site's own fields when applying a preset. `$ndaRequestType` is
 * filled in by the admin service from the site's request types, never by the admin.
 *
 * The vendor preset also has the six context checks that need only field mapping (FR-089).
 * The Assets and playbook checks need more setup, and signatureBlock and routingHint are
 * stretch checks, so the admin adds those by hand.
 */
import type { ValidationDetail } from '../errors';
import type { CheckConfig, DefinitionOfReady, PresetId } from './types';

export const FIELD_PLACEHOLDERS = ['$contractValue', '$counterparty', '$reviewer'] as const;
export type FieldPlaceholder = (typeof FIELD_PLACEHOLDERS)[number];

/** Request types a preset refers to. A check whose request type is not found is left out. */
export const REQUEST_TYPE_PLACEHOLDERS = ['$ndaRequestType'] as const;
export type RequestTypePlaceholder = (typeof REQUEST_TYPE_PLACEHOLDERS)[number];

export interface Preset {
  id: PresetId;
  name: string;
  checks: CheckConfig[];
}

const reviewer: CheckConfig = {
  id: 'reviewer',
  type: 'reviewerAssigned',
  title: 'Reviewer assigned',
  owedBy: 'Preparer',
  fixHint: 'Assign the request, or fill in the Legal reviewer field.',
  enabled: true,
  params: { reviewerFieldId: '$reviewer' },
};

const deadline: CheckConfig = {
  id: 'deadline',
  type: 'deadline',
  title: 'Deadline set and not past',
  owedBy: 'Requester',
  fixHint: 'Set a due date that is today or later.',
  enabled: true,
  params: {},
};

const counterparty = (title: string): CheckConfig => ({
  id: 'counterparty',
  type: 'requiredField',
  title,
  owedBy: 'Requester',
  fixHint: 'Fill in the counterparty name exactly as it appears in the contract.',
  enabled: true,
  params: { fieldId: '$counterparty', fieldName: title.replace(/ filled in$/, '') },
});

const placeholders: CheckConfig = {
  id: 'placeholders',
  type: 'placeholderScan',
  title: 'No placeholder text left in the draft',
  owedBy: 'Preparer',
  fixHint:
    'Replace every placeholder (such as [VENDOR] or TBC). If one is only in an old draft, remove that draft or override this flag.',
  enabled: true,
  params: {},
};

const partyName: CheckConfig = {
  id: 'party-name',
  type: 'partyNameMatch',
  title: 'Counterparty name matches the draft',
  owedBy: 'Preparer',
  fixHint: 'Make the counterparty field and the name in the draft match.',
  enabled: true,
  params: { fieldId: '$counterparty' },
};

/** Context checks for the vendor preset (FR-089), in the order the panel lists them. */
const vendorContext: CheckConfig[] = [
  {
    id: 'other-deal-names',
    type: 'otherDealNames',
    title: "No other deal's names in the draft",
    owedBy: 'Preparer',
    fixHint:
      "Replace the other party's name with this counterparty, and check the rest of the draft was updated too.",
    enabled: true,
    params: { counterpartyFieldId: '$counterparty' },
  },
  {
    id: 'value-in-draft',
    type: 'fieldInDraft',
    title: 'Contract value matches the draft',
    owedBy: 'Preparer',
    fixHint: 'Make the value on the request and the value in the draft match.',
    enabled: true,
    params: { fieldId: '$contractValue', fieldName: 'Contract value', match: 'amount' },
  },
  {
    id: 'earlier-nda',
    type: 'priorRequest',
    title: 'Earlier NDA request resolved',
    owedBy: 'Requester',
    fixHint:
      'Raise the earlier request first, or link the existing one and ask legal to override this flag.',
    enabled: true,
    params: { counterpartyFieldId: '$counterparty', requestTypeId: '$ndaRequestType', requestTypeName: 'NDA' },
  },
  {
    id: 'linked-work',
    type: 'linkedWorkActive',
    title: 'Linked work still going ahead',
    owedBy: 'Requester',
    fixHint:
      'Confirm the request is still needed, then remove the link or ask legal to override this flag.',
    enabled: true,
    params: {},
  },
  {
    id: 'approver-authority',
    type: 'approverAuthority',
    title: 'Approval not recorded by the requester',
    owedBy: 'Approver',
    fixHint: 'Ask an approver who did not raise the request to record the approval.',
    enabled: true,
    params: { source: 'jsm' },
  },
  {
    id: 'counterparty-history',
    type: 'counterpartyHistory',
    title: 'Earlier requests with this counterparty',
    fixHint: '',
    enabled: true,
    params: { counterpartyFieldId: '$counterparty' },
  },
];

export const PRESETS: readonly Preset[] = [
  {
    id: 'nda',
    name: 'NDA',
    checks: [
      {
        id: 'nda-draft',
        type: 'requiredAttachment',
        title: 'NDA draft attached',
        owedBy: 'Requester',
        fixHint: 'Attach the NDA draft with "NDA" in the filename.',
        enabled: true,
        params: { keywords: ['nda', 'non-disclosure'] },
      },
      counterparty('Counterparty name filled in'),
      reviewer,
      deadline,
      placeholders,
      partyName,
    ],
  },
  {
    id: 'vendor',
    name: 'Vendor contract review',
    checks: [
      {
        id: 'signed-quote',
        type: 'requiredAttachment',
        title: 'Quote attached',
        owedBy: 'Requester',
        fixHint: 'Attach the signed quote with "quote" in the filename.',
        enabled: true,
        params: { keywords: ['quote'] },
      },
      {
        id: 'contract-value',
        type: 'requiredField',
        title: 'Contract value filled in',
        owedBy: 'Requester',
        fixHint: 'Fill in the total contract value.',
        enabled: true,
        params: { fieldId: '$contractValue', fieldName: 'Contract value' },
      },
      counterparty('Counterparty name filled in'),
      {
        id: 'finance-approval',
        type: 'approvalRecorded',
        title: 'Finance approval recorded',
        owedBy: 'Approver',
        fixHint: 'Contracts over $50,000 need finance approval. Request it from Finance.',
        enabled: true,
        params: {
          source: 'jsm',
          nameKeyword: 'finance',
          condition: 'valueAbove',
          valueFieldId: '$contractValue',
          threshold: 50000,
        },
      },
      reviewer,
      deadline,
      placeholders,
      partyName,
      ...vendorContext,
    ],
  },
  {
    id: 'employment',
    name: 'Employment contract',
    checks: [
      {
        id: 'contract-draft',
        type: 'requiredAttachment',
        title: 'Draft employment contract attached',
        owedBy: 'Requester',
        fixHint: 'Attach the draft contract with "contract" or "offer" in the filename.',
        enabled: true,
        params: { keywords: ['contract', 'offer'] },
      },
      counterparty('Employee name filled in'),
      reviewer,
      deadline,
      placeholders,
      partyName,
    ],
  },
  {
    id: 'policy',
    name: 'Policy review',
    checks: [
      {
        id: 'policy-draft',
        type: 'requiredAttachment',
        title: 'Policy draft attached',
        owedBy: 'Requester',
        fixHint: 'Attach the policy draft with "policy" in the filename.',
        enabled: true,
        params: { keywords: ['policy'] },
      },
      reviewer,
      deadline,
      {
        id: 'latest-version',
        type: 'latestVersion',
        title: 'Latest version is marked final',
        owedBy: 'Preparer',
        fixHint: 'Upload the final version with "final" in the filename, and only one such file.',
        enabled: true,
        params: { finalKeyword: 'final', keywords: ['policy'] },
      },
      {
        id: 'linked-page',
        type: 'linkedPage',
        title: 'Linked Confluence page has content',
        owedBy: 'Preparer',
        fixHint: 'Link the policy page in Confluence and fill in more than the template.',
        enabled: true,
        params: { minContentChars: 200 },
      },
      placeholders,
    ],
  },
];

export function getPreset(id: PresetId): Preset | undefined {
  return PRESETS.find((p) => p.id === id);
}

/**
 * Replace field placeholders with the site's field IDs. Returns the resolved checks and the
 * placeholders that were needed but not mapped. An unmapped `$reviewer` is dropped instead,
 * because the reviewer check also accepts the assignee.
 */
export function resolvePresetFields(
  preset: Preset,
  fieldMap: Partial<Record<FieldPlaceholder, string>>,
  requestTypes: Partial<Record<RequestTypePlaceholder, string>> = {},
): { checks: CheckConfig[]; missing: FieldPlaceholder[] } {
  const missing = new Set<FieldPlaceholder>();
  const resolve = (value: string): string | undefined => {
    if (!(FIELD_PLACEHOLDERS as readonly string[]).includes(value)) return value;
    const mapped = fieldMap[value as FieldPlaceholder];
    if (mapped === undefined || mapped === '') missing.add(value as FieldPlaceholder);
    return mapped || undefined;
  };

  const checks = preset.checks.flatMap((check): CheckConfig[] => {
    const params: Record<string, unknown> = { ...check.params };
    const typeRef = params.requestTypeId;
    if (typeof typeRef === 'string' && (REQUEST_TYPE_PLACEHOLDERS as readonly string[]).includes(typeRef)) {
      const id = requestTypes[typeRef as RequestTypePlaceholder];
      if (!id) return [];
      params.requestTypeId = id;
    }
    for (const key of ['fieldId', 'valueFieldId', 'reviewerFieldId', 'counterpartyFieldId'] as const) {
      const value = params[key];
      if (typeof value !== 'string') continue;
      if (key === 'reviewerFieldId' && value === '$reviewer' && !fieldMap.$reviewer) {
        delete params[key];
        continue;
      }
      params[key] = resolve(value) ?? value;
    }
    return [{ ...check, params } as CheckConfig];
  });

  return { checks, missing: [...missing] };
}

export interface ApplyPresetArgs {
  presetId: string;
  requestTypeId: string;
  /** Display name; defaults to the request type name in the admin service. */
  name: string;
  fieldMap: Partial<Record<string, string>>;
  /** Request type IDs for `$ndaRequestType` and the like, found by the admin service. */
  requestTypes?: Partial<Record<RequestTypePlaceholder, string>>;
  at: string;
  by: string;
}

/**
 * Build a definition from a preset (FR-054). The result starts at version 1; the admin service
 * bumps it past any existing definition when it saves. Every `$` placeholder the preset needs
 * must be mapped, except `$reviewer` (the reviewer check also accepts the assignee).
 */
export function applyPreset(args: ApplyPresetArgs): {
  definition: DefinitionOfReady | null;
  details: ValidationDetail[];
} {
  const preset = getPreset(args.presetId as PresetId);
  if (!preset) {
    return { definition: null, details: [{ field: 'presetId', message: 'Choose a preset.' }] };
  }
  const fieldMap: Partial<Record<FieldPlaceholder, string>> = {};
  for (const placeholder of FIELD_PLACEHOLDERS) {
    const value = args.fieldMap[placeholder];
    if (typeof value === 'string' && value.trim() !== '') fieldMap[placeholder] = value.trim();
  }
  const { checks, missing } = resolvePresetFields(preset, fieldMap, args.requestTypes);
  const details = missing.map((placeholder) => ({
    field: `fieldMap.${placeholder}`,
    message: `Map ${placeholder} to one of your fields.`,
  }));
  if (details.length > 0) return { definition: null, details };

  return {
    definition: {
      requestTypeId: args.requestTypeId,
      name: args.name,
      version: 1,
      checks,
      presetId: preset.id,
      updatedAt: args.at,
      updatedBy: args.by,
    },
    details: [],
  };
}
