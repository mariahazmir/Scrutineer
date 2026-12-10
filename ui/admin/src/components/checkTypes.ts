import type { CheckConfig, CheckType, OwedBy } from '../types';

export const TYPE_LABELS: Record<CheckType, string> = {
  requiredAttachment: 'Required attachment',
  requiredField: 'Required field',
  approvalRecorded: 'Approval recorded',
  reviewerAssigned: 'Reviewer assigned',
  deadline: 'Deadline set and not past',
  latestVersion: 'Latest draft is marked final',
  linkedPage: 'Linked Confluence page',
  placeholderScan: 'No placeholder text in the draft',
  partyNameMatch: 'Counterparty name matches the draft',
  signatureBlock: 'Signature block present',
  referencedAttachments: 'Referenced schedules attached',
  routingHint: 'Routing hint (information only)',
  otherDealNames: "No other deal's names in the draft",
  fieldInDraft: 'Request field matches the draft',
  priorRequest: 'Earlier request required',
  counterpartyHistory: 'History with this counterparty (information only)',
  linkedWorkActive: 'Linked work still active',
  approverAuthority: 'Approval recorded by the right person',
  playbookCurrent: 'Playbook unchanged (information only)',
  assetRecord: 'Counterparty in Assets',
};

/** Information-only types: no owner or fix hint (matches the engine's INFO_TYPES). */
export const INFO_TYPES: readonly CheckType[] = ['routingHint', 'counterpartyHistory', 'playbookCurrent'];

export const TYPE_HELP: Record<CheckType, string> = {
  requiredAttachment:
    'Flags the request until a file whose name contains one of the keywords is attached.',
  requiredField: 'Flags the request while the field is empty.',
  approvalRecorded: 'Flags the request until an approval is recorded, always or above a value.',
  reviewerAssigned: 'Flags the request until it has an assignee or a reviewer in the field.',
  deadline: 'Flags the request when the due date is missing or already past.',
  latestVersion: 'Flags the request unless the newest draft has the final keyword in its name.',
  linkedPage: 'Flags the request unless a linked Confluence page has enough content.',
  placeholderScan: 'Reads the newest Word drafts (up to 5) and flags placeholder text left in any of them.',
  partyNameMatch: 'Reads the newest draft and flags it when the counterparty name does not appear.',
  signatureBlock: 'Reads the newest draft and flags it when no signature block is found.',
  referencedAttachments:
    'Reads the newest draft and flags each schedule, exhibit or annex it refers to that is neither attached nor in the draft.',
  routingHint: 'Shows a routing suggestion. Never flags.',
  otherDealNames:
    "Reads the newest draft and flags the counterparty of any other request in this project that it names, which usually means it was copied from another deal.",
  fieldInDraft:
    'Reads the newest draft and flags it when a value on the request, such as the contract value or governing law, does not appear in it. Amounts match in any format.',
  priorRequest:
    'Flags the request until a request of another type for the same counterparty, such as an NDA, is resolved in this project.',
  counterpartyHistory:
    'Lists up to three earlier requests with the same counterparty and how they ended. Never flags.',
  linkedWorkActive:
    "Flags the request when an issue linked to it was closed as cancelled, declined, duplicate or won't do.",
  approverAuthority:
    'Flags an approval recorded by the requester themself or, if you name a group, by someone outside it. Uses the issue history.',
  playbookCurrent:
    'Notes in the panel when the linked Confluence playbook was edited after these rules were saved. Never flags.',
  assetRecord:
    'Looks the counterparty up in a JSM Assets object type and flags it when it is missing, its status is not accepted, or its expiry date has passed.',
};

export const OWED_BY_OPTIONS: { label: string; value: OwedBy }[] = [
  { label: 'Requester', value: 'Requester' },
  { label: 'Preparer', value: 'Preparer' },
  { label: 'Approver', value: 'Approver' },
  { label: 'Reviewer', value: 'Reviewer' },
];

const TEMPLATES: { [T in CheckType]: Omit<Extract<CheckConfig, { type: T }>, 'id'> } = {
  requiredAttachment: {
    type: 'requiredAttachment',
    title: 'Signed document attached',
    owedBy: 'Requester',
    fixHint: 'Attach the document, with the keyword in its filename.',
    enabled: true,
    params: { keywords: [] },
  },
  requiredField: {
    type: 'requiredField',
    title: 'Field filled in',
    owedBy: 'Requester',
    fixHint: 'Fill in the field.',
    enabled: true,
    params: { fieldId: '', fieldName: '' },
  },
  approvalRecorded: {
    type: 'approvalRecorded',
    title: 'Approval recorded',
    owedBy: 'Approver',
    fixHint: 'Request the approval.',
    enabled: true,
    params: { source: 'jsm', condition: 'always' },
  },
  reviewerAssigned: {
    type: 'reviewerAssigned',
    title: 'Reviewer assigned',
    owedBy: 'Preparer',
    fixHint: 'Assign the request to a reviewer.',
    enabled: true,
    params: {},
  },
  deadline: {
    type: 'deadline',
    title: 'Deadline set and not past',
    owedBy: 'Requester',
    fixHint: 'Set a due date that is today or later.',
    enabled: true,
    params: {},
  },
  latestVersion: {
    type: 'latestVersion',
    title: 'Final version attached',
    owedBy: 'Preparer',
    fixHint: 'Attach the final version with "final" in its filename.',
    enabled: true,
    params: { finalKeyword: 'final' },
  },
  linkedPage: {
    type: 'linkedPage',
    title: 'Linked page filled in',
    owedBy: 'Requester',
    fixHint: 'Link the Confluence page and fill it in.',
    enabled: true,
    params: { minContentChars: 200 },
  },
  placeholderScan: {
    type: 'placeholderScan',
    title: 'No placeholder text left in the draft',
    owedBy: 'Preparer',
    fixHint: 'Replace every placeholder. If one is only in an old draft, remove that draft or override this flag.',
    enabled: true,
    params: {},
  },
  partyNameMatch: {
    type: 'partyNameMatch',
    title: 'Counterparty name matches the draft',
    owedBy: 'Preparer',
    fixHint: 'Make the counterparty field and the name in the draft match.',
    enabled: true,
    params: { fieldId: '' },
  },
  signatureBlock: {
    type: 'signatureBlock',
    title: 'Signature block present',
    owedBy: 'Preparer',
    fixHint: 'Add a signature block to the draft.',
    enabled: true,
    params: { markers: ['signature', 'signed by', 'signed for and on behalf of', 'executed by'] },
  },
  referencedAttachments: {
    type: 'referencedAttachments',
    title: 'Referenced schedules attached',
    owedBy: 'Requester',
    fixHint: 'Attach each schedule or exhibit the draft refers to, with its name in the filename, such as Schedule_2.pdf.',
    enabled: true,
    params: { labels: ['Schedule', 'Exhibit', 'Annex', 'Appendix', 'Attachment'] },
  },
  routingHint: {
    type: 'routingHint',
    title: 'Routing suggestion',
    fixHint: '',
    enabled: true,
    params: { highRisk: false, suggestion: '' },
  },
  otherDealNames: {
    type: 'otherDealNames',
    title: "No other deal's names in the draft",
    owedBy: 'Preparer',
    fixHint: 'Replace the other party\'s name with this counterparty, and check the rest of the draft was updated too.',
    enabled: true,
    params: { counterpartyFieldId: '' },
  },
  fieldInDraft: {
    type: 'fieldInDraft',
    title: 'Contract value matches the draft',
    owedBy: 'Preparer',
    fixHint: 'Make the value on the request and the value in the draft match.',
    enabled: true,
    params: { fieldId: '', fieldName: '', match: 'amount' },
  },
  priorRequest: {
    type: 'priorRequest',
    title: 'NDA already in place',
    owedBy: 'Requester',
    fixHint: 'Raise the earlier request first, or link the existing one and ask legal to override this flag.',
    enabled: true,
    params: { counterpartyFieldId: '', requestTypeId: '', requestTypeName: '' },
  },
  counterpartyHistory: {
    type: 'counterpartyHistory',
    title: 'Earlier requests with this counterparty',
    fixHint: '',
    enabled: true,
    params: { counterpartyFieldId: '' },
  },
  linkedWorkActive: {
    type: 'linkedWorkActive',
    title: 'Linked work still going ahead',
    owedBy: 'Requester',
    fixHint: 'Confirm the request is still needed, then remove the link or ask legal to override this flag.',
    enabled: true,
    params: {},
  },
  approverAuthority: {
    type: 'approverAuthority',
    title: 'Approved by someone other than the requester',
    owedBy: 'Approver',
    fixHint: 'Ask an approver who did not raise the request to record the approval.',
    enabled: true,
    params: { source: 'field', approvedValues: ['Approved'] },
  },
  playbookCurrent: {
    type: 'playbookCurrent',
    title: 'Playbook unchanged since these rules were saved',
    fixHint: '',
    enabled: true,
    params: { pageUrl: '' },
  },
  assetRecord: {
    type: 'assetRecord',
    title: 'Vendor approved in Assets',
    owedBy: 'Requester',
    fixHint: 'Ask procurement to add or renew the vendor in Assets.',
    enabled: true,
    params: { counterpartyFieldId: '', objectTypeName: 'Vendor' },
  },
};

/** A new check of the given type, with an ID not yet used in the definition. */
export function newCheck(type: CheckType, existing: CheckConfig[]): CheckConfig {
  const base = type.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
  const used = new Set(existing.map((c) => c.id));
  let id = base;
  for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
  return structuredClone({ ...TEMPLATES[type], id }) as CheckConfig;
}

/** Must match the engine's checkRegistry (src/engine/checks/index.ts). */
export const AVAILABLE_TYPES: ReadonlySet<CheckType> = new Set<CheckType>([
  'requiredAttachment',
  'requiredField',
  'approvalRecorded',
  'reviewerAssigned',
  'deadline',
  'latestVersion',
  'linkedPage',
  'placeholderScan',
  'partyNameMatch',
  'signatureBlock',
  'referencedAttachments',
  'routingHint',
  'otherDealNames',
  'fieldInDraft',
  'priorRequest',
  'counterpartyHistory',
  'linkedWorkActive',
  'approverAuthority',
  'playbookCurrent',
  'assetRecord',
]);

export function typeLabel(type: CheckType): string {
  return AVAILABLE_TYPES.has(type) ? TYPE_LABELS[type] : `${TYPE_LABELS[type]} (coming soon)`;
}
