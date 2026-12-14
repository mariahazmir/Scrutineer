# Contract: Custom UI ↔ Resolver API

Both UIs call `invoke(name, payload)` from `@forge/bridge`. Every response is either
`{ ok: true, data }` or `{ ok: false, error: { code, message } }`. Error codes:
`NOT_CONFIGURED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION`, `UPSTREAM` (a Jira or Confluence call
failed).

## Panel resolver (`jira:issuePanel` → `readiness-panel`)

The issue comes from `context.extension.issue` (id, key). The client never supplies it.

| Name | Payload | Returns | Notes |
|---|---|---|---|
| `getPanelState` | — | `{ result: ReadinessResult \| null, definition: DefinitionOfReady \| null, definitionChanged: boolean, privacyMode: boolean, canOverride: boolean, configured: boolean }` | Called on load. Does **not** run the check |
| `runCheck` | — | `{ result: ReadinessResult }` | `trigger: "manual"`. Saves the result, adds it to history and writes the issue property. Target < 5 s (SC-001) |
| `setOverride` | `{ checkId: string, note: string }` | `{ result: ReadinessResult }` | Requires `canOverride`. The note is required (1–500 chars). Then re-runs the full check (trigger `manual`) so the saved result reflects current data plus the override (FR-031/032) |
| `removeOverride` | `{ checkId: string }` | `{ result: ReadinessResult }` | Requires `canOverride`. Recorded in the override log (FR-033) |
| `getHistory` | — | `{ history: ReadinessResult[] }` | Up to 10 |

## Admin resolver (`jira:adminPage` → `scrutineer-settings`)

Access: Jira administrators only. The module enforces this, and every write also checks
`ADMINISTER` (FR-050).

| Name | Payload | Returns | Notes |
|---|---|---|---|
| `getAdminState` | — | `{ settings: Settings \| null, projects: {key,name}[], requestTypes: {id,name,definition: {version, checkCount} \| null}[], statuses: {id,name}[] }` | `requestTypes` and `statuses` are empty until a project is chosen |
| `saveSettings` | `Partial<Settings>` | `{ settings }` | Validates `readyStatusId` and regex patterns |
| `getDefinition` | `{ requestTypeId }` | `{ definition \| null, fields: {id,name,type}[] }` | `fields` fills the field pickers |
| `saveDefinition` | `{ definition }` | `{ definition }` (version +1) | Refused with `VALIDATION` and `details: {checkId, field, message}[]` (FR-056) |
| `deleteDefinition` | `{ requestTypeId }` | `{}` | |
| `listPresets` | — | `{ presets: {id,name,checks: CheckConfig[]}[] }` | nda, vendor, employment, policy (FR-054) |
| `applyPreset` | `{ presetId, requestTypeId, fieldMap: Record<string,string> }` | `{ definition }` | `fieldMap` maps preset placeholders (e.g. `$contractValue`) to site field IDs |
| `getInsights` *(stretch)* | none (always the last 30 days) | `{ days, from, to, caughtAtFirstCheck: {caught,firstChecks}, byRequestType: {id,name,runs,flagged,firstChecks,readyFirstTime,caughtFirstTime}[], byCheck: {requestTypeId,requestTypeName,checkId,title,runs,flags}[] }` (as built in T091: `flagged` = runs needing attention; check IDs are unique only per request type, so byCheck carries the request type) | Never per person (FR-071). ADMINISTER only |

## Portal resolver (`portal-resolver`, module `still-needed`)

| Function | Payload | Returns | Notes |
|---|---|---|---|
| `getStillNeeded` | none (the request comes from the portal context) | `{ checked: boolean, checkedAt?, items: {title, fix}[], disclaimer }` | FR-025. Fetches `/rest/servicedeskapi/request/{key}` as the viewer: a 403 or 404, or a request outside the configured service desk, returns `{ checked: false, items: [], disclaimer }`. `disclaimer` is always the one disclaimer (FR-086); the portal shows it with "As of {when}, when Scrutineer last checked the paperwork on this request." (FR-087). Items are the stored result's open, non-info flags owed by Requester; no reasons or evidence. Customers can call it; anonymous viewers are not supported |

## Trigger (`trigger` → `on-issue-updated`)

- Event: `avi:jira:updated:issue`, `filter.ignoreSelf: true`.
- Runs `runCheck(issueId, "auto")` only when the changelog has `field == "status"` and
  `to == settings.readyStatusId`, and the issue is in `settings.projectKey`.
- When the result is `attention`, posts one internal comment (FR-022):

  ```text
  Scrutineer: Needs attention (3)
  • Signed quote not attached (owed by Requester)
  • Finance approval not recorded (owed by Approver)
  • Placeholder "[VENDOR]" in Draft_v3.docx ¶14 (owed by Preparer)
  Scrutineer checks process steps only. It does not review legal content or give legal advice.
  ```
