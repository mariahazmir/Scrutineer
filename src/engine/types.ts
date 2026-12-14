/**
 * Engine types. These mirror build/specs/001-scrutineering-check/data-model.md exactly.
 * Pure type declarations: no runtime code, no @forge imports (Constitution III).
 */

// ---------------------------------------------------------------------------
// Enumerations
// ---------------------------------------------------------------------------

export const CHECK_TYPES = [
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
  // Context checks (User Story 8, FR-073..FR-080)
  'otherDealNames',
  'fieldInDraft',
  'priorRequest',
  'counterpartyHistory',
  'linkedWorkActive',
  'approverAuthority',
  'playbookCurrent',
  'assetRecord',
] as const;
export type CheckType = (typeof CHECK_TYPES)[number];

/** Information-only types: never a flag, no owner or fix hint (FR-020, FR-076, FR-079). */
export const INFO_TYPES: readonly CheckType[] = ['routingHint', 'counterpartyHistory', 'playbookCurrent'];
export function isInfoType(type: CheckType): boolean {
  return INFO_TYPES.includes(type);
}

export const OWED_BY = ['Requester', 'Preparer', 'Approver', 'Reviewer'] as const;
export type OwedBy = (typeof OWED_BY)[number];

export type Outcome = 'pass' | 'flag' | 'na' | 'overridden';
export type Overall = 'ready' | 'attention' | 'no-definition' | 'not-a-request';
export type Trigger = 'manual' | 'auto' | 'agent';
export type DataKind =
  | 'fields'
  | 'attachmentMeta'
  | 'approvals'
  | 'documentText'
  | 'linkedPage'
  // Context checks (FR-073..FR-080)
  | 'otherRequests'
  | 'issueLinks'
  | 'approvalHistory'
  | 'playbookPage'
  | 'assets';

/** Resolutions that mean "this did not happen" (FR-075, FR-077), compared case-insensitively. */
export const NOT_DONE_RESOLUTIONS: readonly string[] = [
  "Won't Do",
  "Won't Fix",
  'Cancelled',
  'Canceled',
  'Declined',
  'Duplicate',
  'Rejected',
];

export type PresetId = 'nda' | 'vendor' | 'employment' | 'policy';

// ---------------------------------------------------------------------------
// Settings — KVS key `settings`
// ---------------------------------------------------------------------------

export interface Settings {
  projectKey: string;
  serviceDeskId: string;
  readyStatusId: string;
  privacyMode: boolean;
  /** IANA time zone, e.g. "Asia/Shanghai". */
  timeZone: string;
  placeholderPatterns: string[];
  updatedAt: string;
  updatedBy: string;
}

export const DEFAULT_PLACEHOLDER_PATTERNS: readonly string[] = [
  '\\[[A-Z][A-Z0-9 _-]{1,40}\\]',
  'XX/XX/XXXX',
  '\\bTBC\\b',
];

// ---------------------------------------------------------------------------
// CheckConfig params by type
// ---------------------------------------------------------------------------

export interface CheckParamsByType {
  requiredAttachment: { keywords: string[] };
  requiredField: { fieldId: string; fieldName: string };
  approvalRecorded: {
    source: 'jsm' | 'field';
    nameKeyword?: string;
    /** Required when source = "field". */
    fieldId?: string;
    approvedValues?: string[];
    condition: 'always' | 'valueAbove';
    valueFieldId?: string;
    /** Required when condition = "valueAbove". */
    threshold?: number;
  };
  reviewerAssigned: { reviewerFieldId?: string };
  deadline: { dueFieldId?: string };
  latestVersion: { finalKeyword: string; keywords?: string[] };
  linkedPage: { minContentChars: number };
  placeholderScan: { extraPatterns?: string[] };
  partyNameMatch: { fieldId: string };
  signatureBlock: { markers: string[] };
  referencedAttachments: { labels: string[] };
  routingHint: { highRisk: boolean; valueFieldId?: string; threshold?: number; suggestion: string };
  // Context checks (FR-073..FR-080)
  otherDealNames: { counterpartyFieldId: string };
  fieldInDraft: { fieldId: string; fieldName: string; match: 'text' | 'amount' };
  priorRequest: {
    counterpartyFieldId: string;
    requestTypeId: string;
    requestTypeName: string;
    /** Only count requests resolved within this many days. */
    withinDays?: number;
  };
  counterpartyHistory: { counterpartyFieldId: string };
  linkedWorkActive: { notDoneResolutions?: string[] };
  approverAuthority: {
    source: 'jsm' | 'field';
    /** Required when source = "field". */
    fieldId?: string;
    approvedValues?: string[];
    /** Jira group whose members may approve. Empty = any one but the requester. */
    groupName?: string;
  };
  playbookCurrent: { pageUrl: string };
  assetRecord: {
    counterpartyFieldId: string;
    objectTypeName: string;
    statusAttribute?: string;
    okStatuses?: string[];
    expiryAttribute?: string;
  };
}

interface CheckConfigBase {
  /** Stable slug, unique within the definition. Overrides refer to it. */
  id: string;
  /** Plain-language name shown in the panel, ≤ 80 chars. */
  title: string;
  /** Required for every type except routingHint (validated on save). */
  owedBy?: OwedBy;
  /** Required, ≤ 160 chars (FR-005). */
  fixHint: string;
  enabled: boolean;
}

export type CheckConfigOf<T extends CheckType> = CheckConfigBase & {
  type: T;
  params: CheckParamsByType[T];
};

/** Discriminated union over `type`, so `params` narrows with it. */
export type CheckConfig = { [T in CheckType]: CheckConfigOf<T> }[CheckType];

// ---------------------------------------------------------------------------
// DefinitionOfReady — KVS key `def:{requestTypeId}`
// ---------------------------------------------------------------------------

export interface DefinitionOfReady {
  requestTypeId: string;
  name: string;
  /** Starts at 1 and goes up by 1 on every save. */
  version: number;
  /** Display order. Check IDs are unique within the definition. */
  checks: CheckConfig[];
  presetId?: PresetId;
  updatedAt: string;
  updatedBy: string;
}

// ---------------------------------------------------------------------------
// IssueSnapshot (in memory only, never stored)
// ---------------------------------------------------------------------------

export interface AttachmentMeta {
  id: string;
  filename: string;
  mimeType: string;
  size: number;
  /** ISO datetime. */
  created: string;
}

export interface ApprovalInfo {
  name: string;
  /** JSM values: "approved" | "declined" | "pending". */
  finalDecision: string;
}

export interface LinkedPageInfo {
  url: string;
  found: boolean;
  contentChars?: number;
}

export interface DocumentText {
  attachmentId: string;
  filename: string;
  paragraphs: string[];
}

export interface SkippedDocument {
  attachmentId: string;
  filename: string;
  reason: string;
}

export interface IssueSnapshot {
  issueId: string;
  issueKey: string;
  projectKey: string;
  /** null → overall "not-a-request". */
  requestTypeId: string | null;
  statusId: string;
  assigneeAccountId: string | null;
  /** Only the fields that the definition references. */
  fields: Record<string, unknown>;
  attachments: AttachmentMeta[];
  /** null = source unavailable → "Could not verify". */
  approvals: ApprovalInfo[] | null;
  linkedPages: LinkedPageInfo[] | null;
  /** null in privacy mode. */
  documents: DocumentText[] | null;
  skippedDocuments: SkippedDocument[];
  /** YYYY-MM-DD, computed in Settings.timeZone by the service layer. */
  today: string;
  /** What was actually fetched (FR-021, SC-008). */
  dataRead: DataKind[];
  /** Context from the rest of the site (User Story 8). Absent when no check needs it. */
  context?: SnapshotContext;
  /** Products this run could not use at all, and why (FR-080, FR-088). Absent when none. */
  unavailable?: UnavailableSource[];
}

/**
 * Why a whole product could not be read: the site has no Assets, the app has no role on the
 * Assets schema, or the app is installed on Jira but not on Confluence.
 */
export type UnavailableSource = 'assetsAbsent' | 'assetsNoAccess' | 'confluenceNotInstalled';

// ---------------------------------------------------------------------------
// Snapshot context (User Story 8). Each part is undefined when not fetched, and
// null when the source could not be read (→ "Could not verify").
// ---------------------------------------------------------------------------

/** Another request in the legal project, never this one. */
export interface OtherRequest {
  key: string;
  /** The counterparty field's value, as text. */
  counterparty: string;
  requestTypeId: string | null;
  requestTypeName: string | null;
  statusName: string;
  /** Jira status category: "new" | "indeterminate" | "done". */
  statusCategory: string;
  resolution: string | null;
  /** YYYY-MM-DD, or null when unresolved. */
  resolvedOn: string | null;
  /** YYYY-MM-DD. */
  createdOn: string;
}

export interface LinkedIssue {
  key: string;
  summary: string;
  /** How it is linked, from this request's side, e.g. "relates to". */
  linkType: string;
  statusName: string;
  statusCategory: string;
  resolution: string | null;
}

export interface ApprovalActor {
  accountId: string;
  displayName: string;
  via: 'jsm' | 'field';
  /** ISO datetime. */
  at: string;
  /** Membership of the configured group; null when no group is configured. */
  inGroup: boolean | null;
}

export interface PlaybookPage {
  url: string;
  found: boolean;
  title?: string;
  /** ISO datetime of the latest version. */
  lastEdited?: string;
  lastEditedBy?: string;
}

export interface AssetRecord {
  /** The object's key, e.g. "VEN-12". */
  objectKey: string;
  label: string;
  /** Attribute name → first value as text. */
  attributes: Record<string, string>;
}

export interface SnapshotContext {
  /** Requests in the project with the counterparty field filled in (up to 200, newest first). */
  otherRequests?: OtherRequest[] | null;
  linkedIssues?: LinkedIssue[] | null;
  reporterAccountId?: string | null;
  /** Who recorded the approval(s), keyed by check ID. */
  approvalActors?: Record<string, ApprovalActor[] | null>;
  playbookPages?: PlaybookPage[] | null;
  /** Assets objects matching the counterparty, keyed by check ID. */
  assetRecords?: Record<string, AssetRecord[] | null>;
}

// ---------------------------------------------------------------------------
// Override — KVS key `override:{issueId}:{checkId}`
// ---------------------------------------------------------------------------

export interface OverrideLogEntry {
  action: 'set' | 'removed';
  by: string;
  at: string;
  note?: string;
}

export interface Override {
  issueId: string;
  checkId: string;
  active: boolean;
  /** accountId. Must hold SERVICEDESK_AGENT (FR-030). */
  by: string;
  at: string;
  /** Required, 1–500 chars. */
  note: string;
  removedBy?: string;
  removedAt?: string;
  log: OverrideLogEntry[];
}

export const OVERRIDE_NOTE_MAX = 500;

// ---------------------------------------------------------------------------
// CheckOutcome and ReadinessResult — KVS key `result:{issueId}`
// ---------------------------------------------------------------------------

export interface CheckOutcome {
  checkId: string;
  type: CheckType;
  /** Copied from config at run time. */
  title: string;
  outcome: Outcome;
  /** Always present, plain language (FR-004). */
  reason: string;
  /** Required when outcome ∈ {flag, overridden}. */
  owedBy: OwedBy | null;
  /** Required when outcome = flag. */
  fixHint: string | null;
  /** Short snippet, ≤ 200 chars. Never full text. */
  evidence?: string;
  /** Present when outcome = overridden. */
  override?: { by: string; at: string; note: string };
  /** true for routingHint; never counted as a flag (FR-020). */
  info: boolean;
  /** Other requests this result names, if any (FR-083). */
  refs?: RequestRef[];
  /** Present with refs: the reason and evidence without other requests' details (FR-082, FR-083). */
  redacted?: RedactedText;
}

/** Another request named in a result: its key, plus the counterparty or summary quoted. */
export interface RequestRef {
  key: string;
  detail?: string;
}

/** A result's reason and evidence with every other request said as "another request in this project". */
export interface RedactedText {
  reason: string;
  evidence?: string;
}

export const EVIDENCE_MAX = 200;
/** Longest reason any outcome may have (FR-084). */
export const REASON_MAX = 400;

export interface ReadinessResult {
  issueId: string;
  issueKey: string;
  overall: Overall;
  /** Count of outcome = flag. Excludes overridden and info. */
  flagCount: number;
  /** In definition order. */
  outcomes: CheckOutcome[];
  /** ISO with offset; when the run started. */
  runAt: string;
  trigger: Trigger;
  /** accountId for manual or agent runs. */
  runBy?: string;
  privacyMode: boolean;
  definitionVersion: number | null;
  dataRead: DataKind[];
  /** App version, for reproducibility. */
  engineVersion: string;
}

/** Max entries kept in `history:{issueId}` (FR-024). */
export const HISTORY_MAX = 10;

// ---------------------------------------------------------------------------
// ReadinessSummary — issue property `scrutineer.readiness`
// ---------------------------------------------------------------------------

export interface ReadinessSummary {
  state: 'ready' | 'attention' | 'no-definition';
  flags: number;
  checkedAt: string;
}

// ---------------------------------------------------------------------------
// Engine entry point (contracts/engine.md)
// ---------------------------------------------------------------------------

export interface EvaluateInput {
  snapshot: IssueSnapshot;
  /** null → overall "no-definition". */
  definition: DefinitionOfReady | null;
  settings: Pick<Settings, 'privacyMode' | 'placeholderPatterns'>;
  /** Active and inactive. The engine applies active ones. */
  overrides: Override[];
}

export type EvaluateOutput = Omit<ReadinessResult, 'runAt' | 'trigger' | 'runBy' | 'engineVersion'>;

/** What a single check implementation returns. The engine adds id, title, owedBy and fixHint. */
export interface CheckEvaluation {
  outcome: 'pass' | 'flag' | 'na';
  reason: string;
  evidence?: string;
  info?: boolean;
  /** The other requests the reason or evidence names (FR-083). */
  refs?: RequestRef[];
  /** Reason and evidence without those requests' details; required whenever refs is set. */
  redacted?: RedactedText;
}

export interface CheckContext {
  snapshot: IssueSnapshot;
  settings: EvaluateInput['settings'];
  /** When the definition was last saved (ISO), for playbookCurrent. */
  definitionUpdatedAt?: string;
}

export type CheckFn<T extends CheckType = CheckType> = (
  config: CheckConfigOf<T>,
  ctx: CheckContext,
) => CheckEvaluation;

export type CheckRegistry = { [T in CheckType]?: CheckFn<T> };
