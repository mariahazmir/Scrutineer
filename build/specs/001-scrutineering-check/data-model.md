# Data Model: Scrutineering Check

**Feature**: [spec.md](./spec.md) | **Research**: [research.md](./research.md)

All persistent entities live in Forge KVS (R2) unless marked **issue property**. Types are
TypeScript shapes that will live in `src/engine/types.ts`. They are shown here as the contract
for the design, not as implementation.

## Enumerations

| Name | Values |
|---|---|
| `CheckType` | `requiredAttachment`, `requiredField`, `approvalRecorded`, `reviewerAssigned`, `deadline`, `latestVersion`, `linkedPage`, `placeholderScan`, `partyNameMatch`, `signatureBlock`, `referencedAttachments`, `routingHint` |
| `OwedBy` | `Requester`, `Preparer`, `Approver`, `Reviewer` |
| `Outcome` | `pass`, `flag`, `na`, `overridden` |
| `Overall` | `ready`, `attention`, `no-definition`, `not-a-request` |
| `Trigger` | `manual`, `auto`, `agent` |
| `DataKind` | `fields`, `attachmentMeta`, `approvals`, `documentText`, `linkedPage` |

## Settings — key `settings`

| Field | Type | Rules |
|---|---|---|
| `projectKey` | string | Required before any check runs. The legal service project |
| `serviceDeskId` | string | Resolved from `projectKey` |
| `readyStatusId` | string | Required for auto-trigger (FR-053). Must be a status in the project's workflow |
| `privacyMode` | boolean | Default `false` (FR-055) |
| `timeZone` | string (IANA) | Default from the admin's browser (R12) |
| `placeholderPatterns` | string[] | Default `["\\[[A-Z][A-Z0-9 _-]{1,40}\\]", "XX/XX/XXXX", "\\bTBC\\b"]`. Each must compile as a regex |
| `updatedAt`, `updatedBy` | string | Audit |

## DefinitionOfReady — key `def:{requestTypeId}`

| Field | Type | Rules |
|---|---|---|
| `requestTypeId` | string | Must exist in the service desk |
| `name` | string | Display name, defaults to the request type name |
| `version` | integer | Starts at 1 and goes up by 1 on every save. Results record it, so "definition changed since last run" can be shown |
| `checks` | `CheckConfig[]` | Order is the display order. Check IDs are unique within the definition |
| `presetId` | string? | Set when created from a preset (`nda`, `vendor`, `employment`, `policy`) |
| `updatedAt`, `updatedBy` | string | Audit |

Index key `defs:index` → `string[]` of requestTypeIds with definitions, so the admin page can
list them without scanning.

## CheckConfig (embedded in DefinitionOfReady)

| Field | Type | Rules |
|---|---|---|
| `id` | string | Stable slug (e.g. `signed-quote`). Unique in the definition. Overrides refer to it |
| `type` | `CheckType` | |
| `title` | string | Plain-language name shown in the panel, ≤ 80 chars |
| `owedBy` | `OwedBy` | Required, except for `routingHint` |
| `fixHint` | string | Required, ≤ 160 chars (FR-005) |
| `enabled` | boolean | Disabled checks are not evaluated and are shown greyed out in "Definition of ready" |
| `params` | object | Depends on the type (below). Validated on save (FR-056) |

**Params by type** (all required unless marked `?`):

| Type | Params |
|---|---|
| `requiredAttachment` | `keywords: string[]` (≥ 1, matched case-insensitively against the filename) |
| `requiredField` | `fieldId: string`, `fieldName: string` |
| `approvalRecorded` | `source: "jsm" \| "field"`, `nameKeyword?: string`, `fieldId?` (required if source=field), `approvedValues?: string[]`, `condition: "always" \| "valueAbove"`, `valueFieldId?`, `threshold?: number` (required if condition=valueAbove) |
| `reviewerAssigned` | `reviewerFieldId?: string` (assignee is always accepted) |
| `deadline` | `dueFieldId?: string` (default `duedate`) |
| `latestVersion` | `finalKeyword: string` (default `final`), `keywords?: string[]` (which attachments count) |
| `linkedPage` | `minContentChars: number` (default 200) |
| `placeholderScan` | `extraPatterns?: string[]` |
| `partyNameMatch` | `fieldId: string` |
| `signatureBlock` | `markers: string[]` (default `["signature", "signed by", "signed for and on behalf of", "executed by"]`; the UK form was added 8 Dec after the dev-site drafts were missed) |
| `referencedAttachments` | `labels: string[]` (default `["Schedule", "Exhibit", "Annex", "Appendix", "Attachment"]`; added 9 Dec, FR-021) |
| `routingHint` | `highRisk: boolean`, `valueFieldId?`, `threshold?`, `suggestion: string` |

## IssueSnapshot (in memory only, never stored)

The service layer builds this from Jira, JSM and Confluence, then passes it to the pure engine.

| Field | Type | Notes |
|---|---|---|
| `issueId`, `issueKey`, `projectKey` | string | |
| `requestTypeId` | string \| null | null → overall `not-a-request` |
| `statusId` | string | |
| `assigneeAccountId` | string \| null | |
| `fields` | `Record<fieldId, unknown>` | Only the fields that the definition references |
| `attachments` | `{ id, filename, mimeType, size, created }[]` | Metadata only |
| `approvals` | `{ name, finalDecision }[]` \| null | null = source unavailable → "Could not verify" |
| `linkedPages` | `{ url, found: boolean, contentChars?: number }[]` \| null | |
| `documents` | `{ attachmentId, filename, paragraphs: string[] }[]` \| null | **null in privacy mode** |
| `skippedDocuments` | `{ attachmentId, filename, reason }[]` | Unsupported, too large, corrupt |
| `today` | string (YYYY-MM-DD) | Computed in `settings.timeZone` |
| `dataRead` | `DataKind[]` | What was actually fetched (FR-021, SC-008) |

## CheckOutcome (embedded in ReadinessResult)

| Field | Type | Rules |
|---|---|---|
| `checkId` | string | |
| `type` | `CheckType` | |
| `title` | string | Copied from config at run time |
| `outcome` | `Outcome` | |
| `reason` | string | Always present, plain language (FR-004). At most 400 characters (`REASON_MAX`, FR-084) |
| `owedBy` | `OwedBy` \| null | Required when `outcome ∈ {flag, overridden}` |
| `fixHint` | string \| null | Required when `outcome = flag` |
| `evidence` | string? | At most 200 characters (`EVIDENCE_MAX`, FR-084). Short snippet, e.g. `"[VENDOR]" in Draft_v3.docx ¶14`. ≤ 200 chars (room for up to 5 matches plus "+n more"; truncate the last match with "…" if needed). Never full text |
| `override` | `{ by, at, note }`? | Present when `outcome = overridden` |
| `info` | boolean | true for `routingHint` (never counted as a flag, FR-020) |
| `refs` | {key, detail?}[]? | Other requests the reason or evidence names: key, plus the counterparty or summary quoted (FR-083). Set only by otherDealNames, priorRequest, counterpartyHistory and linkedWorkActive |
| `redacted` | {reason, evidence?}? | Present whenever `refs` is: the same result with each named request said as "another request in this project" and no key, counterparty or summary. Used for runs made as the app (FR-082) and for viewers who cannot see a named request (FR-083) |

## ReadinessResult — key `result:{issueId}`

| Field | Type | Rules |
|---|---|---|
| `issueId`, `issueKey` | string | |
| `overall` | `Overall` | `ready` ⇔ no outcome = `flag` and a definition exists (FR-006) |
| `flagCount` | integer | Count of `outcome = flag`. Excludes overridden and info |
| `outcomes` | `CheckOutcome[]` | In definition order |
| `runAt` | string (ISO with offset) | When the run **started**. A save to `result:` only replaces a stored result whose `runAt` is earlier, so an overlapping older run never overwrites a newer one |
| `trigger` | `Trigger` | |
| `runBy` | string? | accountId for manual or agent runs |
| `privacyMode` | boolean | |
| `definitionVersion` | integer \| null | |
| `dataRead` | `DataKind[]` | |
| `engineVersion` | string | App version, for reproducibility |

## ResultHistory — key `history:{issueId}`

`ReadinessResult[]`, sorted by `runAt` newest first, **maximum 10** (FR-024). Every saved run is added, including an overlapping run that lost the `result:` race. Adding an entry drops the oldest.

## Override — key `override:{issueId}:{checkId}`

| Field | Type | Rules |
|---|---|---|
| `issueId`, `checkId` | string | |
| `active` | boolean | |
| `by` | string | accountId. Must hold the SERVICEDESK_AGENT permission (FR-030) |
| `at` | string | ISO |
| `note` | string | Required, 1–500 chars (US2 scenario 4) |
| `removedBy?`, `removedAt?` | string | Set when removed (FR-033) |
| `log` | `{ action: "set" \| "removed", by, at, note? }[]` | Append-only audit trail |

**How an override applies (engine)**: if a check's raw outcome is `flag` and an active override
exists, the outcome becomes `overridden`. If the raw outcome is `pass` or `na`, the override is
ignored for this run but stays stored (US2 scenario 3). If the check has been removed from the
definition, the override is ignored and left as history.

## ReadinessSummary — **issue property** `scrutineer.readiness`

`{ state: "ready" | "attention" | "no-definition", flags: number, checkedAt: string }`. This is
written after every saved run and indexed for JQL (R3). It holds no reasons or evidence.

## State transitions

```text
Overall result of an issue
  (none) ──run──▶ not-a-request | no-definition | ready | attention
  attention ──fix data + run──▶ ready
  attention ──override all flags──▶ ready      (recomputed immediately, saved as a new result)
  ready ──data changes + run──▶ attention
  any ──definition edited──▶ (unchanged until next run; panel shows "definition changed")

Override
  (none) ──set(note)──▶ active ──remove──▶ removed ──set(note)──▶ active
```

## Validation rules on save (FR-056)

- Every check has a non-empty `title`, `fixHint` and `owedBy` (except `routingHint`).
- Required params are present for the type (table above). Numbers must be finite and ≥ 0.
- Regex patterns must compile and be ≤ 200 chars, to avoid slow patterns.
- No duplicate `id` values within a definition.
- `readyStatusId` must belong to the selected project's workflow.

## Context checks (added 9 Dec, User Story 8)

Eight more check types, with their params in `CheckParamsByType` (src/engine/types.ts):

| Type | Params | Outcome |
|------|--------|---------|
| `otherDealNames` | `counterpartyFieldId` | Flag when the newest draft names another request's counterparty (FR-073) |
| `fieldInDraft` | `fieldId`, `fieldName`, `match: text \| amount` | Flag when the value is not in the newest draft (FR-074) |
| `priorRequest` | `counterpartyFieldId`, `requestTypeId`, `requestTypeName`, `withinDays?` | Flag with no resolved earlier request (FR-075) |
| `counterpartyHistory` | `counterpartyFieldId` | Information only (FR-076) |
| `linkedWorkActive` | `notDoneResolutions?` | Flag when linked work was closed as not done (FR-077) |
| `approverAuthority` | `source`, `fieldId?`, `approvedValues?`, `groupName?` | Flag a self-approval or an approver outside the group (FR-078) |
| `playbookCurrent` | `pageUrl` | Information only (FR-079) |
| `assetRecord` | `counterpartyFieldId`, `objectTypeName`, `statusAttribute?`, `okStatuses?`, `expiryAttribute?` | Flag a missing, unaccepted or expired Assets record (FR-080) |

`INFO_TYPES` = routingHint, counterpartyHistory, playbookCurrent: no owner or fix hint, never counted.
Every context check in a definition uses the same counterparty field (validated on save).

`IssueSnapshot.context` (`SnapshotContext`) is present only when an enabled check needs it. Each
part is undefined when not fetched and null when it could not be read ("Could not verify"):
`otherRequests` (up to 200, newest first, this request excluded by the checks), `linkedIssues`,
`reporterAccountId`, `approvalActors` and `assetRecords` (keyed by check ID), and `playbookPages`.
New `DataKind` values: `otherRequests`, `issueLinks`, `approvalHistory`, `playbookPage`, `assets`.

`IssueSnapshot.unavailable` (T133) lists products this run could not use at all:
`assetsAbsent` (no Assets workspace: `assetRecord` is N/A, "Assets isn't available on this site"),
`assetsNoAccess` (Assets refused with 401/403: "Could not verify" naming the Users role on the
schema) and `confluenceNotInstalled` (Confluence refused the page and the app: `linkedPage` says
"Could not verify" and `playbookCurrent` N/A, both saying the app isn't installed on Confluence and
pointing to the setup guide). Absent when there is nothing to report (FR-080, FR-088).
