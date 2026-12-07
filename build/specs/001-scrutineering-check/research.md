# Phase 0 Research: Scrutineering Check

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Date**: 2026-12-07

Each item gives the Decision, the Rationale and the Alternatives considered. Items marked
**VERIFY** need confirming against the live platform during Setup (tasks T001–T010), because
Forge Rovo/MCP modules are still changing.

---

## R1. UI technology for the panel and admin page

- **Decision**: Custom UI (React 18 + Atlassian Design System `@atlaskit/*`), built as **two
  separate Vite builds** (`ui/panel` → `ui/panel/dist`, `ui/admin` → `ui/admin/dist`), each with
  `base: './'`.
- **Rationale**: ADS components give the "coherent product" look judges score under Design. Each
  Forge `resource` serves one directory, so a single multi-page Vite build that writes shared
  `dist/assets` outside each page directory would break. Two builds avoid that.
- **Alternatives**: UI Kit (simpler, no build, but fewer layout and styling options for the
  readiness panel). A single multi-page Vite build was rejected for the resource-directory reason
  above.

## R2. Storage

- **Decision**: Forge Key-Value Store (`@forge/kvs`) for definitions, settings, results, history
  and overrides. A small Jira **issue property** holds only the JQL-searchable summary.
- **Rationale**: KVS is built in, has no egress (Constitution IV) and needs no setup. Values are
  JSON and well under size limits. Keys use the **issue ID**, not the key, because keys change
  when issues move.
- **Alternatives**: Forge SQL (overkill, no relational needs). Storing everything in issue
  properties (visible to other apps and users via REST, harder to keep private).

## R3. JQL search on results (FR-023)

- **Decision**: Write issue property `scrutineer.readiness` = `{ "state": "ready" | "attention" |
  "no-definition", "flags": <number>, "checkedAt": "<YYYY-MM-DDTHH:mm:ss+00:00, no milliseconds: Jira does not index other forms>" }`. Index it with
  a `jira:entityProperty` module: `state` as **string** (alias `scrutineerState`), `flags` as
  **number** (alias `scrutineerFlags`), `checkedAt` as **date** (alias `scrutineerCheckedAt`).
- **Rationale**: Community reports say bare scalar properties are not indexed, so values must
  be fields inside an object. Dates must carry a UTC offset.
- **Notes**: if indexing does not take effect after an upgrade, reinstalling the app is the
  known workaround. This is in the setup troubleshooting notes. **VERIFY** with
  `scrutineerState = "attention"` on the dev site.

## R4. Reading JSM approvals (FR-012, source-spec open question 2)

- **Decision**: First choice is `GET /rest/servicedeskapi/request/{issueIdOrKey}/approval`. An
  approval counts as "recorded" if any approval has `finalDecision == "approved"` (optionally
  matched by name keyword, e.g. "Finance"). **Fallback**: a configured custom field (select or
  checkbox, e.g. "Finance approval" = Approved). The check's `params.source` is `"jsm"` or
  `"field"`.
- **Rationale**: the Cloud API exposes approvals with read scope
  `read:request.approval:jira-service-management`. The fallback keeps the demo working if the
  dev-site workflow has no approval step configured.
- **Alternatives**: always use a field. This is simpler but weakens the "proof, not a click"
  story, so it is kept as the fallback only.

## R5. Automatic trigger (FR-002)

- **Decision**: `trigger` module on `avi:jira:updated:issue` with `filter.ignoreSelf: true`. The
  handler reads `event.changelog.items` and runs only when an item has `field == "status"` and
  `to` equal to the configured ready status ID. No filter `expression` at first.
- **Rationale**: community reports show filter expressions on changelogs can fail deployment for
  being too complex, and their field names are not confirmed. Filtering in code is reliable and
  cheap at legal-desk volumes. `ignoreSelf` stops the app's own comment and property writes from
  re-triggering it.
- **Alternatives**: `avi:jira:transitioned:issue`-style events or Jira Automation webhooks
  (not needed). An expression filter is a later optimisation once the payload is confirmed
  (**VERIFY**).
- **Known limit**: events can arrive minutes late (Constitution VII), so the demo uses manual
  runs and shows automatic results that have already run.

## R6. Rovo action and agent manifest shape

- **Decision**: Declare actions under the manifest `action:` key with `actionVerb: GET`. Inputs:
  `issueKey` (string, required) for the check, and `requestTypeName` or `issueKey` (string,
  optional) for explain-definition. The `rovo:agent` lists both actions, gives a prompt with the
  refusal rules (FR-063), and sets conversation starters.
- **Rationale**: GET fits a read-style check. Agents run from automation only call GET actions.
  A community report says non-GET verbs were invoked unreliably (FRGE-1601).
- **Side effects**: the agent action **evaluates but does not save** the result (it stays
  read-only, matching its GET verb). Its response includes `persisted: false` and the last saved
  result's time. The panel stays the source of truth for the saved result.
- **VERIFIED 2026-12-07 (T009)** against the Forge docs: rovo-agent (updated 2 Oct 2026),
  rovo-action (3 Aug 2026), Rovo agent hello-world (23 Nov 2026) and the manifest reference
  (4 Dec 2026):
  - Actions use the module key **`action`** (not `rovo:action`). Fields: `key`, `name`,
    `function`, `actionVerb` (GET|CREATE|UPDATE|DELETE|TRIGGER), `description` and `inputs`.
    Each input has `title`, `type` (string|integer|number|boolean), `required` and
    `description`.
  - The handler is called as `(payload, context)`. Inputs are top-level on `payload`. When the
    agent is used from a Jira issue, `payload.context.jira` holds `issueKey`, `issueId` and
    `projectKey`, so `issueKey` can be **optional** and default to the current issue.
    `context` holds the user's `accountId`. The docs warn that inputs are extracted by the LLM
    and may be invented, so authorisation must use `context`, never inputs. The handler returns
    a string or a JSON object, up to 5 MB.
  - `rovo:agent` fields: `key`, `name` (≤ 30 chars), `description`, `icon`, `prompt`,
    `conversationStarters`, `actions` and `followUpPrompt`. `prompt` may be a file:
    `prompt: resource:<resourceKey>;<path>`. Use this for `src/rovo/prompt.md` (keep the
    manifest small).
  - `api.asUser()` inside actions is **not documented**. Keep the R7 fallback (`asApp` +
    explicit `permissions/check` with the `context` accountId) and test it in T085.
  - **Tested 2026-12-07 (T088)**: the agent and actions work from Rovo chat opened in Jira.
    From Confluence's Rovo chat (app installed on Jira only) the actions were never invoked and
    Rovo answered "I wasn't able to generate a response". Function keys are limited to 23
    characters. The prompt file sits in its own resource folder (`src/rovo/prompt`).
  - Runtime names: `nodejs26.x`, `nodejs24.x` and `nodejs22.x`. The app uses **`nodejs24.x`**
    (LTS, the one the Rovo hello-world uses).

## R7. Permissions for agent and panel calls (FR-064)

- **Decision**: Resolvers and action handlers call Jira with `api.asUser()`, so Jira enforces
  view permission. If a call returns 403/404, the action returns
  `{ error: "NOT_VISIBLE_OR_NOT_FOUND" }` with no details. If `asUser` is not available inside a
  Rovo action, the fallback is `asApp()` plus an explicit check with
  `GET /rest/api/3/permissions/check` (BROWSE_PROJECTS for the context accountId) before
  anything is returned (**VERIFY**).
- **Override permission (FR-030)**: `GET /rest/api/3/mypermissions?projectKey=…&permissions=SERVICEDESK_AGENT`
  as the user. Only agents can override.
- **Trigger** runs as the app (`asApp`) and touches only the issue in the event.

## R8. .docx text extraction (FR-017–FR-019)

- **Decision**: download with `GET /rest/api/3/attachment/content/{id}` as the user (or the app,
  for the trigger), unzip in memory with **fflate** (`unzipSync`, pure JS, no native code), read
  `word/document.xml`, collect `<w:t>` text and split paragraphs on `</w:p>`. Locations are
  reported as **paragraph numbers**. .docx files have no fixed page numbers, so the source spec's
  "page 2" becomes "paragraph 14". Empty paragraphs are not counted, and tracked deletions
  (`<w:delText>`) are not read. fflate does not check CRCs, so the extractor checks
  `word/document.xml` against the zip's CRC-32: a damaged file is skipped, not read as garbage.
- **Limits**: scan at most the 5 newest `.docx` attachments, each ≤ 10 MB. Corrupt or encrypted
  files are skipped with a reason. Text stays in memory only and is never stored
  (Constitution IV). Only the matched snippet (≤ 40 chars) is kept as evidence.
- **Privacy mode**: the snapshot builder never calls the content endpoint, and document checks
  return Not applicable ("Privacy mode"). The run's `dataRead` list excludes `documentText`.
- **Alternatives**: mammoth or docx libraries (heavier, more than needed). PDF parsing is out
  of scope.

## R9. Linked Confluence page check (FR-016)

- **Decision**: read the issue's remote links (`/rest/api/3/issue/{id}/remotelink`), take
  Confluence page URLs on the same site, get the page ID, then call
  `GET /wiki/api/v2/pages/{id}?body-format=storage` and compute the body length **minus** the
  configured template length (default 200 characters). Body text is discarded straight after
  measuring and never stored or logged.
- **Privacy note**: this reads page body bytes to measure them. It is allowed in privacy mode
  because the Settings define "document text" as **attachments** only. The admin page says this
  next to the toggle. If that is not acceptable, the check can be turned off per definition.
- **Status**: Should priority. It is scheduled after the Must checks.

## R10. Request types and the request-type ID of an issue

- **Decision**: list types with `GET /rest/servicedeskapi/servicedesk/{serviceDeskId}/requesttype`.
  Get an issue's type with `GET /rest/servicedeskapi/request/{issueIdOrKey}` (`requestTypeId`).
  Store `serviceDeskId` and `projectKey` in Settings once the admin picks the legal project.
- **Rationale**: request types are the natural unit for a "definition of ready" (Spec FR-003).

## R11. Internal comment (FR-022)

- **Decision**: `POST /rest/servicedeskapi/request/{issueIdOrKey}/comment` with
  `{ "body": "...", "public": false }`.
- **Alternatives**: a Jira comment with the `sd.public.comment` property `{internal: true}`.
  This is the fallback if the servicedeskapi scope causes install friction.

## R12. "Today" and time zone (FR-014)

- **Decision**: Settings store an IANA `timeZone`, filled from the admin's browser when settings
  are first saved and editable after. The engine receives `today` as an ISO date computed in that
  zone by the service layer. The engine never reads the clock (Constitution III).

## R13. Testing

- **Decision**: **Vitest** for the pure engine (`src/engine`), docx extraction (fixture `.docx`
  files) and snapshot mapping (recorded REST JSON fixtures). Three golden fixtures:
  `legal-12.json`, `legal-13.json`, `legal-14.json`. No end-to-end browser tests. End-to-end runs
  are manual on the dev site using [quickstart.md](./quickstart.md).
- **Rationale**: the engine is pure, so unit tests cover nearly all the logic. Forge has no
  official local emulator for triggers or Rovo.

## R14. MCP exposure (FR-065, stretch)

- **Decision**: add `rovo:mcp` (Preview, at most one per app, `name` ≤ 30 chars) with
  `tools: [run-scrutineering-check]` and the `app.rovo` metadata (`tag` ≤ 8 chars,
  `description` ≤ 100 chars, `keywords[]` ≤ 50 chars combined). That metadata becomes mandatory
  for `rovo:mcp` apps on 2027-01-05, during judging, so include it whether or not it is needed
  before then. External clients need a site admin to turn it on, after which they connect
  at `https://mcp.atlassian.com/forge/<appId>` (**VERIFY**: an older RFC reply showed a `/v1/`
  path). Ship an open-source `skill.md` describing the tool.
- **Rationale**: one module, no new logic (it reuses the same action), and eligible for the MCP
  bonus. Built only after the Must and Should work is done.

## R15. Forge platform limits that shape the design

- Rovo action payload ≤ 5 MB, so results are summarised.
- Keep invocation time well under the function timeout: target < 5 s (SC-001) by fetching
  issue, request, approvals and attachment list in parallel.
- Function memory: fine for ≤ 5 × 10 MB docx files unzipped one at a time.

## Sources

- [Rovo MCP module (Preview)](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/)
- [Rovo action module](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-action/)
- [Build a Rovo MCP hello world app](https://developer.atlassian.com/platform/forge/build-a-hello-world-rovo-mcp/)
- [Rovo action invocation issue (community)](https://community.developer.atlassian.com/t/rovo-agent-action-fails-when-added-to-existing-forge-app/102254)
- [Jira entity property module](https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-entity-property/)
- [Entity property number indexing (community)](https://community.developer.atlassian.com/t/jira-entity-property-indexing-an-issue-property-that-is-a-number-not-working/96812)
- [JSM Cloud REST API – Request group (approvals, comments)](https://developer.atlassian.com/cloud/jira/service-desk/rest/api-group-request/)
- [Forge trigger module](https://developer.atlassian.com/platform/forge/manifest-reference/modules/trigger/)
- [Trigger filter expression complexity (community)](https://community.developer.atlassian.com/t/forge-issue-updated-trigger-filter-expression-is-not-useful/99236)
