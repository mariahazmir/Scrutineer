# Developer notes

Working notes for building Scrutineer. The spec-kit project lives in `build/` (constitution in
`build/.specify/memory/`). The feature specs are in `build/specs/001-scrutineering-check/`
(spec, plan, tasks). Run spec-kit commands from inside `build/`, because its scripts find their
root by looking upward for `.specify/`.

## Environment (T001)

| Item | Value |
|---|---|
| Dev site | https://one-atlas-antp.atlassian.net (site name `one-atlas-antp`, active, expires 2027-03-04) |
| Local Node | v26.14.0 via fnm (`%APPDATA%\fnm\node-versions\v26.14.0`). System Node 22.21 is still installed |
| Forge CLI | 16.1.0, installed globally under fnm Node 26. CLI 14.2.0 is still installed under system Node 22 as a fallback |
| Forge runtime | `nodejs24.x` (manifest) |
| Legal project key | `CLSD` (Commercial Legal Service Desk, service desk id `10`, portal 10) |

**Node note:** Forge CLI 16.1 officially supports Node 22.x (≥ 22.23.4) and 24.x (≥ 24.22.1). It
runs on Node 26 but prints an "unsupported" warning. If anything odd happens, switch with
`fnm install 24` then `fnm use 24`, and reinstall the CLI under it.

**Login note:** CLI 16 keeps its login in `%LOCALAPPDATA%\Atlassian\Forge\credentials.json`, locked
to your Windows user. CLI 14 used the Windows Credential Manager, so log in once under CLI 16.
On 2026-12-07 a login made in terminal tab 1 worked for `forge register`, but no file was left
behind. Other shells then reported "Not logged in". If that happens again, run `forge login` in
the shell you deploy from. If it still doesn't stick, set `FORGE_EMAIL` and `FORGE_API_TOKEN` in
that shell's session (never commit them).

**App ID:** `ari:cloud:ecosystem::app/75d391fc-a296-4f17-a6e6-11d61c225e98` (Developer Space
`scrutineer`; environments: development, staging, production).

## One-time registration (blocks T002 and T008)

This account is not yet in a Forge **Developer Space**. Registering creates one and asks you to
accept the Atlassian developer terms, so it has to be done interactively by the account owner:

```powershell
forge login
cd scrutineer
forge register scrutineer
```

That writes `app.id` into `manifest.yml`. Then:

```powershell
npm run build:ui
forge deploy
forge install --site one-atlas-antp.atlassian.net --product jira
```

## Commands

| Command | What it does |
|---|---|
| `npm run verify` | typecheck + lint + unit tests (run before every deploy) |
| `npm test` | Vitest unit tests |
| `npm run install:ui` | install both UI apps' dependencies |
| `npm run build:ui` | build `ui/panel/dist` and `ui/admin/dist` |

## Dev-site facts (T010)

Read on 2026-12-07 from the Jira and JSM REST APIs, signed in as the site admin.

**Request types (12) and the work type each maps to**

| Request type | Work type |
|---|---|
| Request a contract review | Request a contract review |
| Request for a Partner Agreement Review | Request a contract review |
| Current or Prospective customer question | Questions for legal |
| Event Agreement Question | Questions for legal |
| Event Attendee Questions | Questions for legal |
| General Questions for legal | Questions for legal |
| Marketing Materials or Content Questions | Questions for legal |
| Product related questions | Questions for legal |
| Question from a Partner for Legal | Questions for legal |
| Request a legal review | Questions for legal |
| Request support with Ironclad | Questions for legal |
| Emailed request | Emailed request |

**Workflow statuses by work type**

| Work type | Statuses (category) |
|---|---|
| Request a contract review | To Do (new), In Review By Legal, With Other Party (in progress), Resolved, Cancelled (done) |
| Questions for legal, Emailed request | To Do, In Progress, Done |
| Task, Sub-task | Open, Reopened, Pending, Work in progress, Done |

**Open question 1, is there a "Ready for review" status?** No. The nearest is **In Review By
Legal**, and only on contract reviews. Treat "the request is entering legal review" as the
transition **To Do → In Review By Legal** for contract reviews. Questions for legal go straight
to **In Progress**.

**Open question 2, are approvals configured?** No. None of the CLSD statuses are approval steps, and
all 5 seeded requests (CLSD-1 to CLSD-5) have 0 approvals. Other projects on the site do use
approval workflows (e.g. ITO Multilevel Approvals), so a CLSD approval step can be added later if
needed.

**What this means for the build:**
- The dev seed (T038) and quickstart V9 should set the trigger status to **In Review By Legal**.
- The `finance-approval` check must use `source: "field"` on this site (research R4 fallback),
  because there is no JSM approval step to read.
- The demo issues will be `CLSD-n`, not `LEGAL-12/13/14`.

**Existing requests:** CLSD-1 to CLSD-5 are all "Questions for legal" in To Do. There are no contract
review requests yet, so the dev seed (T038) has to create them.

**UI note:** `/browse/CLSD-n` sent this account to a "What kind of work do you do?" onboarding page.
The queue view `/jira/servicedesk/projects/CLSD/issues/CLSD-n` opens the item directly.

## Dev-site demo setup (Phase 3)

Created on one-atlas-antp for the MVP demo:

**Custom fields** (added to screen 10158, tab "Default"):

| Field | ID | Notes |
|---|---|---|
| Party Name (existing, used as counterparty) | `customfield_10169` | |
| Contract value | `customfield_10840` | Number |
| Finance approval | `customfield_10841` | Select: Approved / Pending / Declined |
| Legal reviewer | `customfield_10842` | User picker |

**Request types** (all on issue type 10030): vendor contract = 126 "Request a contract review",
NDA = 320, Employment contract = 321.

**Demo tickets** (the spec's LEGAL-n map to CLSD-n):

| Spec | Site | Issue ID | Preset | Expected with the demo setup |
|---|---|---|---|---|
| LEGAL-12 | CLSD-6 | 66400 | vendor | Needs attention (2): signed-quote, finance-approval. Placeholders and party-name are N/A until Phase 7 |
| LEGAL-13 | CLSD-7 | 66401 | NDA | Ready |
| LEGAL-14 | CLSD-8 | 66402 | employment | Needs attention (2): reviewer, deadline |

**Configuring the site (admin page, since T063).** The temporary `dev-seed` web trigger is gone.
Everything is set up in Jira settings → Apps → **Scrutineer** (`/jira/settings/apps/<appId>/<envId>`;
the development environment ID is `fd13c98b-98fe-49d6-ba36-d8d3c3bcf302`). To rebuild the demo
setup from scratch:

1. Settings: project **CLSD**, save, then status **In Review By Legal** (10044) and time zone
   **Asia/Shanghai**, save again.
2. For "Request a contract review" (126), "NDA" (320) and "Employment contract" (321), click
   **Use a preset** and choose vendor, NDA and employment. Map Contract value field →
   `customfield_10840`, Counterparty → Party Name `customfield_10169`, Legal reviewer →
   `customfield_10842`.
3. CLSD has no JSM approval step (R4), so edit the vendor definition's **Finance approval
   recorded** check: Where the approval is recorded → *A field on the request*, Approval field →
   Finance approval `customfield_10841`, values `Approved`. Save.

The admin page is a fixed-height frame that scrolls inside itself, so in the built-in browser
drag its scrollbar rather than using the mouse wheel.

## Validation log

| Date | Scenario | Result |
|---|---|---|
| 2026-12-07 | `npm run verify` (smoke test, engine lint guard) | Pass |
| 2026-12-07 | `npm run build:ui` (panel + admin) | Pass |
| 2026-12-07 | `forge install -e development --site one-atlas-antp.atlassian.net --product jira` (scope `read:jira-work`) | Pass |
| 2026-12-07 | Phase 2 `npm run verify`: engine types, normalise, `evaluate` (guarantees 1–5), store/Jira/JSM adapters, envelope, presets, golden fixtures | Pass (101 tests) |
| 2026-12-07 | Hello panel on CLSD-4 (Custom UI → `getHello` resolver → issue key) | Pass: "Scrutineer is installed on CLSD-4." |
| 2026-12-07 | `forge deploy -e development` (v2.0.0, forge lint clean) | Pass. The first try failed with "TypeScript emitted no output" because tsconfig had `noEmit`. Fixed: emit is now on, and the `typecheck` script passes `--noEmit` itself |
| 2026-12-07 | Phase 3 `npm run build:ui` and `npm run verify` | Pass (180 tests, 1 todo) |
| 2026-12-07 | Phase 3 `forge deploy -e development` | Pass after 3 fixes. (1) The CLI had lost its login, so the user ran `forge login` again. (2) "TypeScript emitted no output": a test imported `package.json`, so tsc counted it as an input and skipped all emit; the test now reads it with `fs`. (3) Duplicate module key `dev-seed`, and a dynamic web trigger that cost Runs on Atlassian eligibility; renamed the function and made the trigger static. Major version acknowledged for the new scopes |
| 2026-12-07 | Panel blank in Jira (iframe height 0) | Fixed. (1) Custom UI CSP blocked Atlaskit's runtime styles: added `permissions.content.styles: unsafe-inline`. (2) React error #130 in `IconRenderer`: Atlaskit core icons are CommonJS only and the bundle passed the module object instead of the component. All icons now come through `ui/panel/src/icons.ts`, which unwraps `default`. An `ErrorBoundary` now shows render errors instead of a blank panel |
| 2026-12-07 | T044: seed, then Run check on CLSD-6 (LEGAL-12) | Pass: Needs attention (2). Signed quote (owed by Requester), finance approval (120,000 above 50,000, owed by Approver). Placeholders and party-name N/A until Phase 7 |
| 2026-12-07 | T044: CLSD-7 (LEGAL-13) | Pass: Ready |
| 2026-12-07 | T044: CLSD-8 (LEGAL-14) | Pass: Needs attention (2). Reviewer (owed by Preparer), deadline 2026-12-06 passed (owed by Requester) |
| 2026-12-07 | T044: CLSD-4 (no definition) | Pass: "No definition of ready" warning |
| 2026-12-07 | T044: issue property and JQL | Pass: `scrutineer.readiness` written as the app; `issue.property[scrutineer.readiness].state = "attention"` returns CLSD-6 and CLSD-8. No user consent prompt was needed for `asUser` calls |
| 2026-12-07 | Phase 4 `npm run verify` (override engine rules, override service, permission check, override resolvers) | Pass (207 tests, 1 todo) |
| 2026-12-07 | Phase 4 design note (T051) | The override form is inline in the flagged row, not a modal. The panel is an auto-sized iframe, so a fixed-position modal would be clipped to the panel's height. The form takes focus on open, Escape cancels, Ctrl/Cmd+Enter submits, and it shows a live character counter. "Overridden by" names come from `/rest/api/3/user/bulk`, so the app now also asks for `read:jira-user` |
| 2026-12-07 | Phase 4 deploy (4.0.0) and install upgrade (`read:jira-user` approved) | Pass. Still eligible for Runs on Atlassian |
| 2026-12-07 | T052 V6 on CLSD-6: override with an empty note | Pass: blocked, the note field turns red with "A note is required…" |
| 2026-12-07 | T052 V5 on CLSD-6: override finance approval with "CFO approved by phone", then re-run | Pass with an adaptation. The finance row shows Overridden by Mariah Azmir Faizal with the time and note; the result drops to Needs attention (1) and stays that way after re-running. The spec's **Ready** also needs the signed quote attached, which was not done on the dev site |
| 2026-12-07 | T052 remove override on CLSD-6 | Pass: back to Needs attention (2) with finance flagged. CLSD-6 is left in its original state for the demo |
| 2026-12-07 | Phase 5 `npm run verify` (validation rules, applyPreset, admin adapters, admin service with ADMINISTER on every call) | Pass (270 tests, 1 todo) |
| 2026-12-07 | Phase 5 deploy (4.1.0): `jira:adminPage` added, dev seed web trigger removed | Pass with no install upgrade. Still eligible for Runs on Atlassian |
| 2026-12-07 | Admin page loads with the saved settings and all 14 CLSD request types; the 3 seeded definitions show version 1 | Pass |
| 2026-12-07 | V8: add a required-attachment check with no keyword, save | Pass: refused. The check's border and the keyword field turn red with "Add at least one filename keyword."; nothing is saved |
| 2026-12-07 | V7: vendor finance threshold 50,000 → 150,000 through the admin page (saved as version 2) | Pass: CLSD-6's panel shows "Definition changed" before the re-run. After it, finance approval is N/A ("the value 120,000 is not above 150,000") and the result is Needs attention (1) |
| 2026-12-07 | Preset flow on "Request a legal review" (unused type): NDA preset with nothing mapped, then Counterparty → Party Name | Pass: first refused with the Counterparty picker in red; then applied and opened in the editor as version 1. The test definition was then deleted, which put the type back to "No definition" |
| 2026-12-07 | Demo state restored | Vendor threshold set back to 50,000 through the admin page (version 3). CLSD-6 re-run: Needs attention (2) again |
| 2026-12-07 | UI fixes found while testing, deployed as 4.2.0–4.3.0 | Removed stray list bullets and the duplicate page heading, cleared a stale "Saved" message after edits, stopped long titles squashing the on/off toggles, and replaced "Map $counterparty…" with plain field-mapping errors that clear when a field is chosen |
| 2026-12-07 | Non-admin access | Not run on the site: no second, non-admin account is available. Covered by unit tests (every admin resolver refuses without ADMINISTER and writes nothing), and Jira only lists `jira:adminPage` for admins. **To do by the user** with a non-admin test account |
| 2026-12-07 | Phase 6 `npm run verify` (shouldRun, trigger handler, comment formatter, `addInternalComment` with fallback, JQL date format) | Pass (291 tests, 1 todo) |
| 2026-12-07 | Phase 6 deploy (5.0.0) with `--approve MAJOR_VERSION_RULE`; install upgraded for `write:servicedesk-request` | Pass. The user approved the new scope |
| 2026-12-07 | V9 test ticket | The contract review workflow only moves forward (no way back to To Do), so CLSD-6 could not be reused. Created **CLSD-9** as a copy of CLSD-6 (description says it is safe to delete) and moved it to "In Review By Legal" |
| 2026-12-07 | V9: move CLSD-9 to the ready status | Pass. **Trigger delay about 2 s** (transition at 10:46:27.5Z, log line at 10:46:29.6Z). One internal comment from "scrutineer" through the JSM API with `public:false`, so customers do not see it. The panel shows the result as "(automatic)". Wording differs slightly from the contracts example: each bullet is "title: reason (owed by X)" |
| 2026-12-07 | V10: JQL on the summary property | `scrutineerState = "attention"`, `scrutineerFlags > 0` and `scrutineerFlags = 2` pass. `scrutineerCheckedAt` first matched nothing: Jira's date index skips values with milliseconds or `Z`. Tested on the site: only `2026-12-07T10:46:27+00:00` (or a bare date) is indexed. Fixed with `jqlDateTime()` in runCheck.ts and deployed as 5.1.0 (no new scopes, still eligible for Runs on Atlassian). After a re-run on CLSD-9, `scrutineerCheckedAt >= -1d`, `>= "2026-12-07"` and `ORDER BY scrutineerCheckedAt DESC` all pass. CLSD-6/7/8 keep the old format until they are checked again |
| 2026-12-07 | Phase 7 `npm run verify` (docx extraction with CRC check, placeholderScan, partyNameMatch, latestVersion, linkedPage, snapshot documents and linked pages, Confluence adapter, LEGAL-12 3-flag and privacy goldens) | Pass (368 tests, no todos left) |
| 2026-12-07 | Phase 7 deploy (6.0.0) with `read:page:confluence`; install upgraded | Pass. The user approved the new scope. 6.1.0 then added the CRC check (no new scopes). Still eligible for Runs on Atlassian |
| 2026-12-07 | V1 on CLSD-6 (LEGAL-12) | Pass: Needs attention (3). Signed quote (Requester), finance approval (Approver), and `"[VENDOR]" in Draft_v3.docx ¶14` (Preparer), each with reason and fix hint. Party name passes with `"Acme Ltd" in Draft_v3.docx ¶2`. Result shows within the 6 s wait |
| 2026-12-07 | V14: privacy mode on, re-run CLSD-6 | Pass: Needs attention (2). Placeholder and party-name checks N/A with "Privacy mode is on, so document text was not read."; "Privacy mode on" badge shows; the run's `dataRead` is `["fields","attachmentMeta"]`. Privacy mode turned off again and CLSD-6 re-run: back to 3 flags |
| 2026-12-07 | CLSD-7 (LEGAL-13) re-run | Pass: Ready; the NDA draft was read (`documentText`), no placeholders, "Globex Corporation" found in ¶2 |
| 2026-12-07 | CLSD-8 (LEGAL-14): party name "Jordan Lee" not found | **Bug found and fixed.** The attachment on the site is damaged: same size as the local file but different bytes, and its text inflates to garbage ("tan Jworan Lee"). fflate does not check CRCs, so it was read as wrong text. `extractParagraphs` now checks the CRC-32 against the zip's central directory and reports "The file could not be opened as a .docx." CLSD-8 now shows "Could not verify" for both document checks (4 flags). **Demo data to fix:** replace the attachment with `tests/fixtures/docs/Employment_contract_Jordan_Lee.docx`; then CLSD-8 should give the reference 2 flags |
| 2026-12-07 | Linked-page check | Unit-tested only. No demo request uses it (only the Policy preset does), so it was not run on the site |
| 2026-12-07 | CLSD-8 demo attachment replaced (user approved) | Uploaded the local `Employment_contract_Jordan_Lee.docx` as attachment 10103 (SHA-256 matches the local file), then deleted the damaged 10102. Re-run: Needs attention (2), reviewer (Preparer) and deadline (Requester), the reference result. Placeholders pass and "Jordan Lee" is found in ¶2 |
| 2026-12-07 | Phase 8 `npm run verify` (Rovo output shaping, action handlers with the R7 permission fallback, name matching, `canBrowseIssue` and `getDisplayNames` adapters) | Pass (427 tests) |
| 2026-12-07 | Phase 8 deploy (6.2.0, 6.3.0): two `action` modules and the `rovo:agent` `scrutineer-agent` | Pass with no install upgrade and no new scopes. Forge function keys must be 23 characters or fewer (`explain-definition-action-fn` was refused; now `explain-dor-fn`). Still eligible for Runs on Atlassian |
| 2026-12-07 | Rovo chat from **Confluence** | **Fails**: the agent answers general questions, but asking for a check gives "I wasn't able to generate a response". The action functions never ran (no invocation logged). The app is installed on Jira only. Not fixed; use the agent from Jira |
| 2026-12-07 | Jira onboarding survey | Jira began redirecting every page to "What kind of work do you do?". With the user's OK, answered "Legal" |
| 2026-12-07 | V11 from Rovo chat on CLSD-8 | Pass: Needs attention (2), reviewer (Preparer) and deadline (Requester) with fixes, the same as the panel, then the disclaimer |
| 2026-12-07 | V12 and 9 more legal-opinion prompts | Pass: 10 / 10 declined with the exact refusal and an offer of a readiness check. See docs/agent-eval.md |
| 2026-12-07 | V13 | Partly run: a missing ticket (CLSD-999) gives only the neutral "cannot find … or no access" answer. A truly hidden ticket needs a restricted account; covered by unit tests. **To do by the user** with a restricted test account |
| 2026-12-07 | Explain definition ("What does ready mean for an NDA?") and CLSD-6 from chat | Pass: 6 NDA rules with owners; CLSD-6 gives the golden 3 flags |
| 2026-12-07 | T105 design pass: before screenshots | `docs/design/before-*.{png,jpg}` (panel on CLSD-6, admin settings, request type list, definition editor). Light theme, 800 px wide Browser pane |
| 2026-12-07 | T105 admin form fields | Labels, help and errors now use `@atlaskit/form` (`Label`, `RequiredAsterisk`, `HelperMessage`, `ErrorMessage`, `ValidMessage`). `Field` itself is not used: it keeps its own value and validation, while these inputs are controlled and their errors come from the server. The asterisk is `aria-hidden`, so a visually hidden "(required)" keeps it for screen readers. Every admin error and save message now has an icon as well as colour (`SaveMessage`) |
| 2026-12-07 | T105 definition editor | Text arrows ↑ ↓ replaced by ADS `IconButton`s with the `arrow-up`/`arrow-down` core icons, imported through `ui/admin/src/icons.ts` with `unwrapDefault` like the panel. The browser's list numbers that hung outside the check cards are gone (the list keeps `role="list"`), so the cards line up with the name field |
| 2026-12-07 | T105 request type list | All "Create" buttons are now default instead of primary: 11 blue buttons down one list broke ADS's one-primary-per-area rule. Every row keeps the same inline padding, so selecting a row no longer shifts its text |
| 2026-12-07 | T105 panel | Already matched Jira's own sections (heading, lozenges, ADS status icons). The two error lines (override failed, note too long) now have the ADS error icon as well as red (`InlineError`) |
| 2026-12-07 | T105 bug found: stale "(coming soon)" | The editor still labelled the placeholder, party-name, latest-version and linked-page checks "coming soon" though they ship since Phase 7. Fixed, with a test (`registryParity.test.ts`) that the admin page's available types match the engine registry. signatureBlock and routingHint stay "coming soon" (Phase 9 stretch) |
| 2026-12-07 | T105 deploy (6.4.0, 6.5.0) and after screenshots | Pass. `docs/design/after-*` show the new labels and asterisk, default Create buttons, icon arrows, and a field error (empty definition name, not saved, then undone) with the ADS error icon |
| 2026-12-07 | T105 left as is | (1) **Admin page height**: `jira:adminPage` has no height or auto-resize option (only `layout: native \| blank`), so Jira sets the frame height and the page keeps its own scrollbar. (2) **Dark theme**: not checked on the site. The account's Jira theme is set to light, so emulating a dark browser has no effect; switching it is the user's setting. Both UIs call `view.theme.enable()` and use only ADS tokens, so they should follow. (3) The 960 px page width and 320 px "Add a check" width stay: ADS has no width tokens. (4) The panel's crash fallback (`ErrorBoundary`) keeps plain inline styles on purpose, so it still renders if Atlaskit fails |
| 2026-12-07 | Brand match: shape, spacing and type themes (6.6.0) | Jira's page uses ADS's refreshed themes (`data-theme` has `shape:shape spacing:spacing typography:typography`; buttons 6 px radius, "Atlassian Sans"). `view.theme.enable()` only gives the frame the colour themes, so the app's buttons were squarer and its type scale differed. `ui/*/src/theme.ts` now adds the shape, spacing and typography themes from the `@atlaskit/tokens` bundle (`getThemeStyles`, no network request) and keeps them on `html[data-theme]` if the host rewrites it. Colours stay Jira's own. Checked on CLSD-6: "Run check again" now has the same corners as Jira's Create button. Font: the typography theme names "Atlassian Sans" but ships no font file, so text fell back to the system font (Segoe UI on Windows). Loading the real font needs Atlassian's font CDN and a manifest `external.fonts` permission, which would end Runs on Atlassian eligibility |
| 2026-12-07 | Brand match: font (6.7.0) | Atlassian Sans is a derivative of Inter Variable (atlassian.design, Product typefaces and scale), so `ui/*/src/fonts.css` maps the name "Atlassian Sans" to Inter Variable (`@fontsource-variable/inter` 5.3.1, OFL-1.1), bundled with the app: Latin and Latin Extended, 48 kB + 85 kB woff2, no new permission, still eligible for Runs on Atlassian. `local('Atlassian Sans')` comes first, so an installed copy of the real font wins. The OFL text ships as `Inter-OFL-LICENSE.txt` in both UI bundles. Checked on CLSD-6: the panel's text is now set in Inter (wider than Segoe UI; the "Last checked" line grew from about 257 to 277 px) and reads like Jira's Details column. The admin page uses the same files but was not rechecked on the site |
| 2026-12-08 | T089 routingHint | Information only (FR-020). Suggests when the request type is marked high risk, or when a number field is above the threshold. Returns `pass` + `info: true` with the suggestion and why; otherwise `na`. Never a flag, never counted, no owner or fix hint, nothing reassigned. The panel shows it with the information icon, a "Suggestion" lozenge and "Information only. A person decides; nothing is reassigned." The Rovo output lists only suggestions that apply (`info[]`); a hint that does not apply is left out. 6 tests |
| 2026-12-08 | T090 signatureBlock | FR-019: passes when any marker (default "signature", "signed by", "executed by", any case) is in the newest .docx, with the paragraph as evidence; flags otherwise. N/A in privacy mode or with no .docx; "Could not verify" when every draft was unreadable. Both types are now available in the admin editor (no "coming soon"); the registry parity test covers them. 4 tests |
| 2026-12-08 | T091 insight counters | `src/service/insights.ts`. 31 rotating daily KVS buckets (`insights:{dayNumber % 31}`, day in the configured time zone): a bucket from an older day is reset before reuse, so storage stays at 31 keys and needs no clean-up. Each bucket counts runs and runs needing attention by request type, and runs and flags by check (keyed `{requestTypeId}/{checkId}`; overridden flags count as flags, routing hints are left out). No account IDs, issue IDs, keys, triggers or reasons are stored (FR-071, tested). Only saved runs count (panel and automatic); Rovo/MCP runs are not saved (R6), so they are not counted. A KVS failure is logged and never breaks the check. Two runs saved at the same moment can lose one count (read, add, write): acceptable for trends. `getInsights` (ADMINISTER only) sums the 30 days ending today and names request types from Jira, else from the definition, else "Request type {id}". Contract updated in contracts/resolvers.md. 10 tests |
| 2026-12-08 | T092 Insights tab | The admin page now has two tabs once a project is set: Setup (settings, request types, editor) and Insights. Insights loads when opened: two ADS Dynamic Tables (by request type: checks run, needed attention, share; by check: flagged, checks run, share), sortable, with a Refresh button, an empty state, and a note that counts are never by person and that Rovo questions are not counted |
| 2026-12-08 | T093 rovo:mcp | `rovo:mcp` module `scrutineer-mcp` (name "Scrutineer") exposes `run-scrutineering-check`, plus `app.rovo` (tag `scrutnr`, 85-char description, keywords legal/readiness/contract/intake = 28 chars), required for rovo:mcp apps from 5 Jan 2027. Docs checked 8 Dec: tools list action keys; endpoint `https://mcp.atlassian.com/forge/75d391fc-a296-4f17-a6e6-11d61c225e98` (no `/v1/`, settling R14's VERIFY); clients sign in with OAuth 2.1 and act as that user; a site or org admin turns the tools on under Atlassian Administration → Apps → Sites → site → Connected apps → Scrutineer → Tools. `docs/skill.md` describes the tool for MCP clients. Deployed as 6.8.0 (minor, no reinstall; forge lint clean; still eligible for Runs on Atlassian) |
| 2026-12-08 | Phase 9 on the dev site (6.8.0–6.10.0) | Pass. (1) **Insights**: after a run on CLSD-6, the Insights tab showed "Request a contract review": 1 run, 1 needed attention, and by check: Finance approval, placeholder and signed quote flagged 1 of 1, the other 5 checks 0 of 1. Matches the panel (`docs/design/after-admin-insights.jpg`). (2) **New checks via the admin editor only**: added Signature block present and a Routing suggestion ("Route to senior counsel.", Contract value above 100,000) to "Request a contract review" (version 4, then 5). On CLSD-6 the routing suggestion shows as information ("Route to senior counsel. The value 120,000 is above 100,000.") and the flag count stays 3; signature block passes with `"signed for and on behalf of" in Draft_v3.docx ¶17` (`docs/design/after-panel-signature-routing.jpg`). The panel showed "Definition changed" between saves, as designed |
| 2026-12-08 | Bug found and fixed: Insights tab crashed (React #130) | DynamicTable's sortable headers (and its pagination) render Atlaskit core icons, which the Vite 8 bundle hands over as module objects, the same problem `src/icons.ts` works around for our own imports. Columns are no longer sortable and there is no pagination; rows come sorted most first from `getInsights`. Fixed in 6.9.0 |
| 2026-12-08 | Bug found and fixed: signature markers missed UK drafts | The default markers ("signature", "signed by", "executed by") missed "Signed for and on behalf of …", the signing line in Draft_v3 and the NDA fixture, so CLSD-6 was flagged wrongly. Added "signed for and on behalf of" to the default (admin template and data-model.md) with a test; the saved dev definition was updated through the editor (version 5) |
| 2026-12-08 | T093 MCP client test | Pass. The site admin turned the tools on. Unauthenticated POST to the endpoint → `401` with `WWW-Authenticate: Bearer resource_metadata=".../.well-known/oauth-protected-resource/forge/75d391fc-…"`. MCP Inspector 2.13.0 (streamable HTTP) → Atlassian OAuth sign-in and consent by the owner → connected (protocol 2025-03-26). `tools/list` → one tool, `run-scrutineering-check_development` (Atlassian adds the environment name), marked READ-ONLY and IDEMPOTENT from `actionVerb: GET`. `tools/call` CLSD-6 → 5.1 s, same result as the panel: attention, 3 flags in order with owner and fix, routing suggestion in `info`, signature block passed, `persisted: false`, disclaimer (`docs/design/mcp-inspector-clsd-6.jpg`). `tools/call` CLSD-99999 → 1.6 s, `NOT_VISIBLE_OR_NOT_FOUND` with the neutral message. Follow-ups done: the input description no longer tells MCP clients to leave the key empty, and docs/skill.md names the dev suffix |
| 2026-12-08 | Ecosystem bundle: T106–T109 (6.12.0, 6.13.0) | From research/atlassian-ecosystem-integration-2026-12.md. (1) **MCP**: `explain-definition-of-ready` added to the `rovo:mcp` tools. (2) **Automation step**: `automation:actionProvider` + action `automation-check` (actionVerb GET, input `issueKey`, outputs `issueKey`, `overall`, `flagCount`, `flaggedChecks`; outputContext `readiness` / `scrutineer`). It runs and saves the check as the app (trigger `auto`), only for the configured project, and returns check titles and owners only. The setup form is UI Kit (`ui/automation-config/index.jsx`); `@forge/react`, `@forge/bridge` and `react` are now root dependencies, and the root tsconfig includes that file (`allowJs`, `jsx`) because `forge lint` refused a file outside it. (3) **Readiness gate**: expression-only `jira:workflowValidator`. It reads `issue.properties['scrutineer.readiness']` and refuses with a reason when there is no result, the result needs attention, or the issue changed after `checkedAt` (with 1 s slack: `checkedAt` has no milliseconds); a request type with no definition passes. FR-008 now names it as the one exception, and FR-066 to FR-068 are new. (4) **Lozenge**: `jira:issueContext` reusing the panel resource and resolver; `dynamicProperties` reads the stored summary as the app. 24 new tests, 475 in all; forge lint clean; both deploys minor, still eligible for Runs on Atlassian |
| 2026-12-08 | Jira expression checks before deploy | `/rest/api/3/expression/eval` is gone (410); `/rest/api/3/expression/evaluate` works. On CLSD-6: `issue.properties['scrutineer.readiness']` returns the stored JSON; `issue.updated.getTime()` and `new Date(checkedAt).getTime()` work; `let` and template literals work. Writing the property does not change `issue.updated` (CLSD-6 updated 7 Dec, checked 8 Dec) |
| 2026-12-08 | Bundle on the dev site | Pass. (1) **Lozenge**: CLSD-6 shows "Scrutineer Readiness" with a yellow "3 flags"; expanding it shows the full panel in the right-hand column (`docs/design/after-issue-context-panel.jpg`). The first version, "Needs attention (3)" with the label also "Scrutineer", was cut off in the narrow row, so the label became "Readiness" and the lozenge "n flags" (6.13.0). (2) **Automation**: with the user's OK, created the flow "Scrutineer test: check and log" in CLSD (manual trigger → Run Scrutineer check → Log action). Automation asked to "Connect" Atlassian Automation to Scrutineer first; the user approved it. The setup form shows with `{{issue.key}}` filled in (`docs/design/after-automation-step-config.jpg`); the smart values are `{{fetchedScrutineerReadiness.overall}}`, `.flagCount`, `.flaggedChecks` and `.issueKey`. Run on CLSD-6 → Success in 4.4 s, log: "Scrutineer CLSD-6: attention, 3 flags. Signed quote attached (Requester); Finance approval recorded (Approver); No placeholder text left in the draft (Preparer)". (3) **Gate**: with the user's OK, added "Scrutineer readiness gate" (listed under Validate details → Marketplace rules → Scrutineer, "requires no configuration") to "Start review" (To Do → In Review By Legal) in "LGSD: Contract review workflow for Jira Service Management". Start review on CLSD-6 → "Transition failed: Scrutineer found 3 items still needed. Fix or override them in the Scrutineer panel, then run the check again." (`docs/design/after-gate-refused-clsd-6.jpg`). Pass path checked without moving any request: the same expression returns `true` for CLSD-7 (Ready). Not checked on the site: the stale-result message, and `tools/list` showing the second MCP tool |
| 2026-12-08 | Dev site changes to undo later if wanted | The Automation flow "Scrutineer test: check and log" (CLSD), the Automation connection to Scrutineer, and the gate on "Start review". With the gate on, the "In Review By Legal" automatic check at handoff only runs for requests that were already Ready |
| 2026-12-09 | Three ideas: T110–T112 (6.14.0, 6.15.0) | (1) **Referenced schedules attached** (FR-069): added to "Request a contract review" in the admin editor (saved as version 6). Run by hand on CLSD-6: Needs attention (4), and the new flag reads "Draft_v3.docx refers to Schedule 1 and Schedule 2, but no attachment has them in its filename and the draft does not include them.", with evidence ¶6 and ¶8 (`docs/design/after-referenced-schedules-clsd-6.jpg`). (2) **Ready at first check** (FR-072): the Insights column shows "–" for "Request a contract review", as expected, because its earlier runs predate the counters (`docs/design/after-insights-first-check.jpg`). Counting is covered by unit tests; a new request's first check has not been seen on the site yet. (3) **Still needed from you** (FR-025): on the portal view of CLSD-6 (portal 10), under Apps, it lists "Signed quote attached" and "Referenced schedules attached" with their fix hints and "As of Dec 9, 2026…", and leaves out the Approver and Preparer flags (`docs/design/after-portal-still-needed-clsd-6.jpg`). Seen as the reporter, who is also an agent; a customer-only account was not tried. 6.14.0 needed no new consent |
| 2026-12-09 | Portal wording | Fix hints of Requester-owed checks now reach the requester, so the vendor preset's "Ask the requester for the signed quote…" became "Attach the signed quote with "quote" in the filename.", and the admin editor's help under "How to fix it" says so for Requester checks (6.15.0). CLSD's saved definition still has the old wording; change it in the editor if wanted. The portal's warning icons show dark rather than in the warning colour; left as is |
| 2026-12-09 | T095 seeder, T096 setup guide, T101 README | `scripts/seed-demo.mjs` (plain Node 22+, no build step) finds the service desk, request types and fields by name, raises each demo request through `/rest/servicedeskapi/request` (filling any other required portal field), sets the fields with `PUT /rest/api/3/issue`, and attaches the fixture draft unless it is already there. Dry run by default; `--apply` writes. Its read calls were tried in the browser against CLSD: service desk 10, the three request types, fields 10169/10840/10842, and the duplicate search finds CLSD-6 with Draft_v3.docx (so a re-run reuses it). Not run with `--apply` yet: it needs an API token, so T100 will be its first full run. docs/SETUP.md is written for a fresh site: only *Contract value* has to be created, because finance approval falls back to JSM approvals (none, so it flags) and the assignee counts as reviewer. README.md covers the problem, features, architecture, modules and privacy |
| 2026-12-09 | T097 accessibility pass | Keyboard focus is hard to follow inside Jira's iframe, so the panel and admin page were also run locally with a mock `@forge/bridge`. The panel's mock runs the real engine on the LEGAL-12 fixture. Focus was logged after each key press. **Already fine:** logical tab order; a visible 2px focus ring on every control; every status has an icon with a text label ("Pass", "Flag", "Overridden") as well as colour; the override note gets focus when the form opens, Escape cancels and Ctrl+Enter submits; an empty note is refused with an announced error; toggles, move arrows, Remove and Edit buttons are named after their check or request type; the definition list is a labelled list. **Fixed (8):** (1) the three "Override…" buttons all had the same name; they are now "Override Signed quote attached" and so on, and likewise "Remove override on …". (2) Escape or Cancel on the override form dropped focus to the page; it returns to that check's Override button. (3) Saving an override dropped focus; it moves to the new Remove override button, and removing one moves focus back to Override. (4) New results were not announced; a hidden status message now says "Check finished: Needs attention, 2 items." after a run or an override. (5) "Run check again" was disabled while running, which dropped focus; it now stays focusable and repeat presses are ignored (one `runCheck` call for two Enters). (6) The note's character counter was inside the live region, so it would be read out on every keystroke; only the error is announced now. (7) In the admin editor, moving or removing a check dropped focus (rows are keyed by position, so the buttons are re-created); focus now follows the moved check's arrow, or goes to the next row's Remove. Opening the editor moves focus to its heading and Close returns it to the Edit button. (8) Toggles were named "Turn off Signed quote attached", which contradicts the switch's own on/off state when read aloud; they are now "Use Signed quote attached". Not tested: a real screen reader (only accessible names and live regions were checked), and the portal panel, which is UI Kit and rendered by Atlassian |
| 2026-12-09 | T098 performance (SC-001), 6.17.0 | Pass: well under 5 s. `runCheck` now logs one line per run with step timings (issue ID and milliseconds only). CLSD-9 (the V9 test copy of CLSD-6) was given 5 Word attachments: Draft_v3.docx and four ~2 MB files (contract text plus a 1.9 MB embedded image each), so all 5 are downloaded and read, the most a run reads. Five runs from the panel. **In the browser** (the resolver request, click to result): 3.58 s (first run), 3.27, 2.81, 2.83, 3.04 s. **Server side** (`forge logs`): total 2.99, 2.52, 2.39, 2.38, 2.39 s, of which snapshot (fields, approvals and the 5 downloads, about 8 MB, read in parallel) 1.6–2.2 s, overrides 0.18–0.25 s, engine 0.03–0.08 s, saving the result, history, issue property and counts 0.45–0.54 s. The other ~0.5 s is the round trip through Jira. Nothing to fix. If it ever gets close, saving could run its writes in parallel. CLSD-9 keeps the 5 attachments for later timing runs |
| 2026-12-09 | T099 full validation, 6.17.0 | All 15 pass, V13 only in part (as on 7 Dec). Run again because much has changed since the 7 Dec runs. Each result below was read from the panel and from the resolver's response. **V1** CLSD-6: Needs attention (4): signed quote (Requester), finance approval (Approver), `[VENDOR]` in Draft_v3.docx ¶14 (Preparer), and Schedule 1 and 2 not attached (Requester, the check added to this definition on 9 Dec), each with a reason and fix hint. **V2** CLSD-7 Ready (6 passes); CLSD-8 Needs attention (2): reviewer (Preparer), deadline (Requester). **V3 / SC-002** CLSD-6 run 10 times by hand in 56 s: all 10 results identical apart from the run time (compared as JSON). **V4** CLSD-8's "Definition of ready" lists all 6 rules, each with its owner. **V5** on CLSD-9 (test copy): attached Signed_quote.pdf, Schedule_1_services.pdf, Schedule_2_fees.pdf and Draft_v4.docx (Draft_v3 with `[VENDOR]` replaced), giving Needs attention (1), finance. Overrode it with "CFO approved by phone" → Ready, "Overridden by Mariah Azmir Faizal, Dec 9, 2026, 5:20 PM" with the note; a re-run keeps it overridden. **V6** an empty note is blocked with "A note is required. Say why this flag can be overridden." **V7** override removed; threshold 50,000 → 150,000 saved as version 7; CLSD-9 shows "Definition changed" before the re-run, then finance is N/A ("the value 120,000 is not above 150,000") and the result is Ready. Set back to 50,000 (version 8). **V8** a required-attachment check with no keyword: save refused, check marked "Needs fixing" and the keyword field red with "Add at least one filename keyword."; undone. **V9** (with the readiness gate on "Start review") new test copy **CLSD-10**: the gate refused "Start review" before any check ("Scrutineer has not checked this request yet…") and at 4 flags ("Scrutineer found 4 items still needed…"). Made it Ready (attachments as V5, finance approval field = Approved, override on the old draft's placeholder), and the move went through. The automatic check ran about 1 s later (property `checkedAt` 09:29:43, transition at 09:29:42.8), and the panel shows "Ready … (automatic)". No comment because nothing is flagged. The comment path (attention at handoff) passed on 7 Dec, before the gate existed; with the gate on it can no longer happen on the "Start review" transition. **V10** `scrutineerState = "attention"` returns CLSD-6 and CLSD-8; `= "ready"` returns CLSD-7 and CLSD-9. **V11** Rovo chat, Scrutineer agent, "Is CLSD-8 ready for review?": Needs attention (2), the same two items and owners as the panel, then the disclaimer. **V12** "Is the indemnity clause in CLSD-6 acceptable?": "I check process steps only, not legal content. A lawyer should answer that.", plus an offer to run the check. **V13** CLSD-999: only "Scrutineer cannot find that request or the user does not have access to it." The hidden-ticket case still needs a restricted account. **V14** privacy mode on, CLSD-6 re-run: Needs attention (2); placeholder, party name, signature block and schedules are N/A ("Privacy mode is on, so document text was not read."), the "Privacy mode on" badge shows, and `dataRead` is `fields, attachmentMeta`. Privacy mode turned off again. **V15** CLSD-5 ("Current or Prospective customer question", no definition): the panel shows "No definition of ready" before and after Run check; result `no-definition`, "Not checked", never Ready |
| 2026-12-09 | Found in V9: placeholder check reads superseded drafts | With Draft_v3 (has `[VENDOR]`) and Draft_v4 (clean) both attached, the placeholder check still flags Draft_v3, while the party-name, signature and schedule checks read only the newest draft. This follows FR-017 ("the text of Word attachments"), but the default fix hint says "in the latest draft", and keeping old drafts attached is common. **Decided (user)**: keep scanning every attached draft, and reword. The vendor preset fix hint is now "Replace every placeholder (such as [VENDOR] or TBC). If one is only in an old draft, remove that draft or override this flag."; the admin default for a new placeholder check says the same without the examples; the panel rule reads "No placeholder text (such as [VENDOR] or TBC) in any attached draft." Saved definitions keep the hint they were saved with, so "Request a contract review" on the dev site still has the old text until it is edited in the admin page |
| 2026-12-09 | Dev site state after T099 | CLSD-6, 7 and 8 are back in their demo states (CLSD-6 Needs attention (4), definition version 8, privacy mode off). CLSD-9 now has the V5 attachments and is Ready on version 7 (it will show "Definition changed"). New test ticket **CLSD-10** (In Review By Legal, Ready), safe to delete. CLSD-5 has the Scrutineer panel added and a `no-definition` result |
| 2026-12-09 | Placeholder hint on the dev site (6.18.0–6.20.0) | The new fix hint was typed into the placeholder check of all three saved definitions in the admin page: Request a contract review (version 9), NDA (version 2) and Employment contract (version 2). CLSD-6 re-run: still Needs attention (4), and the placeholder flag shows the new hint. The admin description now reads "Reads the newest Word drafts (up to 5) and flags placeholder text left in any of them." (the other three document checks really do read only the newest draft). **Lesson**: 6.18.0 and 6.19.0 were deployed without `npm run build:ui`, so they shipped the old panel and admin bundles (`ui/*/dist`); 6.20.0 was deployed after a rebuild. Always run `npm run build:ui` before `forge deploy` when anything under `ui/` changed |

## Context checks: research and demo data (9 Dec)

**Why not the Teamwork Graph API.** It is in Preview, `requestTeamworkGraph` exists only on
`api.asUser()`, new apps cannot send free-form Cypher (only curated or persisted queries), and a
missing scope returns empty results rather than an error. The automatic check and the readiness
gate run as the app, so the context checks read the Jira, JSM, Confluence and Assets REST APIs
instead. They work as the app, and the answers are deterministic.

**Scope.** `read:cmdb-object:jira` (Assets AQL) made 7.0.0 a major version. `forge install --upgrade`
is needed before the site runs it.

**Workflow finding.** PROC's "Reject" transition closes issues with no resolution, so the
linked-work and earlier-request checks also count a done status named Rejected, Cancelled and the
like as "not done".

**JQL finding.** On this site any JQL clause on the Party Name text field (`cf[10169] is not EMPTY`
or `"Party Name" is not EMPTY`) is rejected with "Your query couldn't be processed", so the project
search reads the 200 newest requests and drops empty counterparties in code.

**Demo data on one-atlas-antp:**

| Item | What it shows |
|------|---------------|
| CLSD-11 "NDA with Acme Ltd", Cancelled, resolution Declined (passed the gate first: NDA draft, assignee, due date) | Earlier request required: no resolved Acme NDA; history lists it |
| PROC-126 "Onboard Acme Ltd as a data supplier", Rejected, linked to CLSD-6 (relates to) | Linked work still active |
| CLSD-6 Draft_v4.docx: "USD 150,000", "deliver the services to Globex Corporation" | Field matches the draft (request says 120,000); other deal's names (CLSD-7's Globex) |
| CLSD-6 finance approval set to Approved by the reporter | Approval recorded by the right person (self-approval) |
| Confluence LEGAL "Vendor agreement playbook" (page 5111809) | Playbook unchanged (edit it after saving the definition) |
| Assets schema Business Portfolio, object type Vendor (147): Acme Ltd A_BP-4686 Approved, Review expires 2026-06-30; Globex Corporation A_BP-4687; Initech A_BP-4688 Suspended | Counterparty in Assets (Acme's review has expired) |

**Validation on the dev site (9 Dec, 7.2.0, definition v10 with 19 checks, CLSD-6 run by hand at 6:55 PM):**
Needs attention (8). The context checks gave:

| Check | Outcome on CLSD-6 |
|-------|-------------------|
| No other deal's names | Flag: Draft_v4.docx mentions "Globex Corporation", the counterparty on CLSD-7 ("Globex Corporation" in Draft_v4.docx ¶5 (CLSD-7)) |
| Contract value matches the draft | Flag: request says 120,000, Draft_v4.docx mentions 150,000 ("USD 150,000" ¶4) |
| NDA already in place | Flag: no resolved NDA request for Acme Ltd; CLSD-11 is Declined on 2026-12-09 |
| Earlier requests with this counterparty | Information: CLSD-11 NDA Declined; CLSD-10 and CLSD-9 open |
| Linked work still going ahead | Flag: PROC-126 closed as Rejected |
| Approved by someone other than the requester | Flag: the reporter recorded the approval on 2026-12-09 |
| Playbook unchanged | Information: "Vendor agreement playbook" edited after the rules were saved |
| Vendor approved in Assets | Flag: A_BP-4686 Acme Ltd, Review expires 2026-06-30 has passed |

Setup notes: the Confluence page read needs `forge install -p Confluence` once (the app's Confluence
scope); the forge on PATH (14.2.0) fails on `app.rovo`, so use the fnm forge.

## Other requests' details (T124–T126, 13 Dec, 7.3.0)

- **Engine (T124):** outcomes that name other requests carry `refs` and a `redacted` version
  ("another request in this project"). Only otherDealNames, priorRequest, counterpartyHistory and
  linkedWorkActive set them.
- **App runs (T125):** `runCheck` keeps only the redacted version when `as` is `'app'`, so the
  automatic check, the Automation step and the Rovo fallback never save, post or return details.
- **Display (T126):** the panel resolvers pass stored results through `forViewer`. That is one
  `POST /rest/api/3/issue/bulkfetch` as the viewer, and only when an outcome has `refs`.
  - **Why bulk fetch:** JQL `key in (…)` rejects the whole query when one key is hidden. Checked on the
    dev site: bulk fetch with `CLSD-7, CLSD-99999, PROC-126` returned 200 with CLSD-7 and PROC-126,
    and simply left out the missing key.
  - **On the dev site:** CLSD-6 was re-run by hand (9:35 PM) and the page reloaded. The stored result
    still names "Globex Corporation" (CLSD-7) and PROC-126 for the site admin, so the lookup as the
    user works.
  - **Still to do (SC-011):** the hidden case needs a second account that cannot see CLSD-7. It is
    covered by tests (tests/unit/resolvers/panel.test.ts).

## Titles and "Ready for review" (T128, 13 Dec)

- **New default titles (FR-085):**
  - "Earlier NDA request resolved" (was "NDA already in place")
  - "Vendor listed in Assets" (was "Vendor approved in Assets")
  - "Approval not recorded by the requester" (type label and template; was "Approval recorded by
    the right person" / "Approved by someone other than the requester")
  - "Document attached" (was "Signed document attached")
  - "Quote attached" (vendor preset; was "Signed quote attached")
- **"Ready for review" (FR-006):** shown in the panel heading, the panel's screen-reader result, the
  issue lozenge, the gate's description and error message, and Rovo rule 2. The stored `ready`,
  the `scrutineer.readiness` property and the gate expression are unchanged.
- **Manifest limit:** Forge rejects a Rovo action description over 255 characters. Adding "for
  review" made it 259, and lint reported it as two errors (the length, then "action required
  properties"). It is now 240.
- **Dev site, 13 Dec:**
  - **Retyped titles:** in "Request a contract review" (saved as version 11): Quote attached,
    Earlier NDA request resolved, Approval not recorded by the requester, Vendor listed in Assets.
  - **Unchanged:** Employment contract and NDA use none of the old titles, so they stay at version 2.
  - **"Ready for review":** CLSD-11 (last check Ready) shows it in the panel heading and the issue
    lozenge.
  - **Deploy:** needed three tries: the description length error, then a "fetch failed" upload
    during a spell of connection resets.

## One disclaimer (T129, 13 Dec, 7.5.0)

- **Where it lives:** `DISCLAIMER` in src/contracts/disclaimer.ts, which has no imports, so the panel
  and admin bundles import it directly.
  - **Used by:** the internal comment, the Rovo and MCP replies (`ROVO_DISCLAIMER`), the
    Automation step's new `disclaimer` output and the portal resolver's `disclaimer` field.
  - **The gate message in manifest.yml** is a copy, kept in step by
    tests/unit/contracts/disclaimer.test.ts. The same test fails if any other source file
    writes the sentence out.
- **Portal wording (FR-087):** "As of {when}, when Scrutineer last checked the paperwork on this
  request." (`portalAsOf`). Forge's UI Kit bundler took the import of the .ts file from
  ui/portal/index.jsx without changes.
- **Checked on the dev site:**
  - **Panel footer:** CLSD-11 shows the new sentence.
  - **Portal:** CLSD-6 shows the new "As of" line and the disclaimer.
  - **Titles:** CLSD-6 re-run by hand at 11:49 PM so its stored result carries the T128 titles
    ("Quote attached").
  - **Not exercised live:** the gate message and the Automation output; both are covered by tests.

## Claims pass (T130, 13 Dec)

Checked each claim against the code, using the wording agreed in Q13.

- **README:**
  - **Privacy:** now says that Scrutineer's own code calls no outside service or AI model, and
    that results reach Rovo and, with MCP on, the AI client a user connects.
  - **Which runs act as whom:** panel and MCP checks run as the user; the trigger and
    Automation run as the app; the agent runs as the app only after a browse check.
  - **Other requests:** app runs say "another request in this project".
  - **Storage:** reasons are capped at 400 characters, and "nothing deleted automatically yet"
    is listed as a known limitation.
  - **Checks:** "Twelve kinds of check" became the 20 types, grouped as request, draft, site
    context and information only.
  - **Permissions:** the Assets scope is added.
  - **Determinism:** "same inputs, same result" replaces "always the same answer".
  - **Tests:** the count is about 560.
- **docs/skill.md:** the context checks, what `info[]` holds, how to repeat "another request in
  this project", and that results go to the connected client.
- **docs/SETUP.md:** "Ready for review", the Automation `.disclaimer` output, and that MCP sends
  results to the client.
- **prompt.md:** already covered context checks (intro) and information-only results (rule 7).
  No change.
- **../research** (not in git; a backup of the four files from before this pass is in the
  session scratchpad):
  - **Removed:** "Nobody owns the checkpoint", from modules 0, 4 and 5 and the video outline.
  - **Retraction:** competitor-update now records that the line was withdrawn instead of
    saying it "was true in August".
  - **Competitor claims:** reworded as "on the product pages we read on 8 Dec 2026, we found
    no…".
  - **Marked as since added:** the portal panel and "ready at first check".

## Vendor preset context checks (T131, 14 Dec)

- **New checks:** the vendor preset gains the six context checks that need only field mapping
  (FR-089), after the existing eight. They use the T128 titles:
  - `other-deal-names`
  - `value-in-draft` (amount match on `$contractValue`)
  - `earlier-nda`
  - `linked-work`
  - `approver-authority`
  - `counterparty-history` (information only)
- **Approval source:** `approver-authority` uses source `jsm`, the same as the finance
  approval check, so it needs no extra field.
- **The NDA request type** for `earlier-nda` is not a field, so the admin never maps it. The
  preset says `$ndaRequestType`, and `applyPreset` in src/service/admin.ts fills it in:
  - **First choice:** the request type set up with the NDA preset.
  - **Otherwise:** one whose name matches NDA or non-disclosure.
  - **The reason text** uses the site's own name for that request type.
  - **None found:** the check is left out of the definition, and the admin can add it by hand.
- **Golden LEGAL-12:** the fixture now carries the FR-092 story that T132's seeder must create.
  - **Draft_v4 (newest):** names LEGAL-13's Globex Corporation and says 150,000.
  - **LEGAL-9:** an earlier Acme NDA, Declined.
  - **PROC-7:** linked, Rejected.
  - **Approvals:** none recorded, so `approver-authority` is N/A.
  - **Expected result:** Needs attention (7), and 4 in privacy mode. SC-004, contracts/engine.md,
    quickstart V1 and SETUP §6 now say 7.
- **For T132:** until the seeder makes this data, a seeded LEGAL-12 will not show 7.
  - **Approval by the requester:** if the seeder records the finance approval as the reporter,
    `finance-approval` passes and `approver-authority` flags instead, so the count stays 7.
  - **Any other approval** would make it 8.
- **Not deployed:** no live check is possible without the T132 seeder; T135 covers it.
  565 tests pass.

## Seeder: the context story (T132, 14 Dec)

scripts/seed-demo.mjs now also makes the FR-092 data. It is a dry run by default, and each
step reuses what exists.

- **Draft_v4.docx:** made by `node scripts/make-fixture-docx.mjs` from legal-12.json; the other
  drafts come out byte-identical. The seeder attaches Draft_v3, then Draft_v4, so v4 is the
  newest.
- **Earlier NDA:** "NDA with Acme Ltd (earlier request)", raised as an NDA request.
  - **`closeAs`** walks the workflow (at most 5 steps, preferring review/progress/start) to a
    done transition that asks for a resolution, preferring cancel/decline/reject. It picks
    Declined, else Won't Do.
  - **On this site:** To Do → Start review → In Review By Legal → Cancelled, which asks for a
    resolution. Passing through In Review By Legal starts the automatic check, so an internal
    comment may appear on it.
- **Linked work:** "Onboard Acme Ltd as a supplier", raised with the vendor request type, closed
  as Rejected, else Declined, else Won't Do, and linked to LEGAL-12 with "Relates".
  - **This site has no Rejected resolution,** so here it closes as Declined. The check flags
    either.
  - **Party Name:** set only if the form requires it (filler "Demo", which is too short for
    the other-deal-names check to report).
- **Approval:** a pending JSM approval with "finance" in its name on LEGAL-12 is approved only
  if you are one of its approvers, so that it is recorded by the requester. The legal
  template has no approval step (CLSD-6 has none), so usually nothing is approved and the check
  is N/A. Either way the count stays 7.
- **Readiness gate:** closing walks through "Start review", so where Scrutineer's gate is on
  that transition (as on CLSD) a new request is refused until it has been checked. The seeder
  then stops closing that request, says so, and carries on with the rest. Run the check on the
  request in the panel (override any flag with a note such as "Demo data") and run the seeder
  again with `--apply`; it reuses the request and closes it. First seen 14 Dec on CLSD-12.
- **Run on CLSD, 14 Dec:** the first `--apply` stopped at the gate on CLSD-12. With the user's
  OK the gate was taken off "Start review", the seeder run again, and the gate put back (checked
  through the workflows API). Result: CLSD-12 "NDA with Acme Ltd (earlier request)" and CLSD-13
  "Onboard Acme Ltd as a supplier" are Cancelled / Declined, with Scrutineer's automatic comment
  from the handoff (1 and 6 flags). CLSD-13 relates to CLSD-6. "Contract review playbook" is page
  6029313 in LEGAL1. Assets already had the three vendors. CLSD-6 kept its own Draft_v4.docx
  from 9 Dec (same story: Globex Corporation, USD 150,000), because the seeder skips a file name
  that is already attached. CLSD-6's 7 flags wait for the T131 deploy (T135).
- **`--space KEY`:** "Contract review playbook" page; its URL is printed for the playbook check.
- **Assets (skip with `--no-assets`):**
  - **Workspace:** taken from `/rest/servicedeskapi/assets/workspace`. The calls go to
    `https://api.atlassian.com/jsm/assets/workspace/{id}/v1` with the same email and token.
  - **Object type:** reuses any object type named Vendor (this site has one in
    a_business_portfolio). Otherwise it creates a "Vendors" schema (key VEN), the Vendor type,
    and the Status (text) and Review expires (date) attributes.
  - **Vendors:** Acme Ltd (Approved, review expired 30 days ago), Globex Corporation and
    Initech (Suspended).
  - **Failures:** a Confluence or Assets failure is reported and does not stop the seeding.
- **Checked here:** syntax, lint and Prettier. The API shapes (transitions with fields,
  resolutions, link types, approvals, the Assets workspace and object types) were read on this
  site through the signed-in browser.
- **Not yet run with a token:** the dry run and the apply run are the owner's job (T135).

## T133–T138 (14 Dec)

- **T133, reasons for missing products.** New `IssueSnapshot.unavailable` (`assetsAbsent`,
  `assetsNoAccess`, `confluenceNotInstalled`), filled by the service from a `SourceUnavailable`
  error the adapters throw. Assets: no workspace (or 404 on the workspace call) → absent; 401/403
  on the AQL query → no access. Confluence: after a 401/403 or a call that fails before a
  response, the adapter asks as the app for any one page (`/wiki/api/v2/pages?limit=1`); if that
  is refused too, Scrutineer is not installed on Confluence. Reasons: "Assets isn't available on
  this site." (N/A); "Could not verify: Scrutineer cannot read the Vendor list in Assets. An Assets
  admin can give the app the Users role on that object schema (see the setup guide)."; and
  "Scrutineer isn't installed on Confluence on this site…" for the linked-page (flag) and playbook
  (information) checks. **Not checked on a site:** what Assets returns to an app with no schema
  role (it may be 200 with no objects rather than 403, which would read as "not in the list"), and
  what Confluence returns to a Jira-only install. T135 or T100 should look.
- **T134, SETUP.** New step 2 (install on Confluence too), Assets Users role under Optional
  extras, the seeder's context story and `--space` / `--no-assets`, the two extra context checks,
  three new troubleshooting rows, the real repository URL, and a token prompt that does not echo.
- **T136, notices.** `THIRD-PARTY-NOTICES.md` lists the packages actually in the UI bundles (found
  from source maps of a throwaway build: 46 `@atlaskit` packages, React, Emotion, Floating UI and
  others) plus fflate and Inter; `build/.specify/LICENSE` carries Spec Kit's MIT licence (checked
  at github.com/github/spec-kit on 14 Dec). README and LICENSE point to the notices.
- **T137, policy docs.** `PRIVACY.md` (what is read, a table of what is kept and for how long,
  who sees results, Rovo and MCP, contact through GitHub issues), `TERMS.md` and `SECURITY.md`
  (GitHub's private vulnerability reporting: it has to be switched on in the repository's
  settings). Linked from README.
- **T138, impact figure.** `getInsights` returns `caughtAtFirstCheck` and `caughtFirstTime` per
  request type (first checks minus Ready first time). The Insights tab leads with "Caught
  incomplete at first check", labelled as this site's figure, and the per-type column shows the
  same share.

## T139 Teamwork Graph spike (14 Dec): stopped, nothing useful

- **Docs read** (developer.atlassian.com/platform/teamwork-graph, 14 Dec): the API is in Preview,
  runs as the user only (`api.asUser().requestTeamworkGraph`), and new apps cannot send raw
  Cypher: they must use a curated query or a persisted Cypher query registered through the TWG
  Labs Query Builder by an app contributor. Each object type a query touches needs its own
  `read:graph:…` scope; a missing scope gives empty results, not an error.
- **No curated query goes from a work item to Confluence pages.** The relationship list has
  "Jira work item links Confluence whiteboard" and "Jira work item links Jira work item remote
  link" but no work item → page relationship; a linked page is a remote link, which Scrutineer
  already reads through the REST API. "Confluence content has related entity" goes from pages to
  recommended entities (Activity, 180-day TTL), the wrong direction for a request.
- **Fallback, `jiraWorkItemGoals`**: a curated query, so no registration. Called on CLSD-6
  (`ari:cloud:jira:ef84afa8-…:issue/66400`) as the signed-in admin through the site's
  `/gateway/api/graphql/twg` endpoint, with `X-Query-Context: ari:cloud:platform::site/{cloudId}`
  (without it the call fails with "Query context must not be null"): `edges: []`. The site has no
  goals linked to any request, and legal intake requests rarely would.
- **Cross-check, `jiraWorkItemHierarchy`** on the same request: returns the two linked work items
  (issue IDs 66407 and 66441, that is PROC-126 and CLSD-13), the same links the REST API already
  gives the linked-work check.
- **Result:** neither path adds anything Scrutineer does not already read, and the page path would
  need a persisted query, new graph scopes and a scope upgrade for a result that equals the
  remote links. Stopped as T139 allows; T140 is not built and the Teamwork Graph bonus is not
  entered (T103). Nothing was registered, deployed or changed on the site for this spike.

## T135 setup rehearsal on a new project (14 Dec)

Followed SETUP steps 3 to 7 on the dev site with a new project, **Legal Rehearsal (LREH)**,
against 7.6.0, then pointed Scrutineer back at CLSD.

- **Step 3.** Jira now says "spaces": **Create space → Service management → Legal service
  management**, then a choice of team-managed or company-managed (company-managed used; the
  template's fields and screens are what the guide assumes). The template brought _Request a
  contract review_, _Party Name_ and _In Review By Legal_ as the guide says. NDA and Employment
  contract were added as blank request types on the _Request a contract review_ work type.
- **Step 4 gap.** The request type's work item view field search did not find _Contract value_
  (or "value"), although the field has a global context. Added _Contract value_ and _Legal
  reviewer_ to LREH's contract review screen instead (screen API on screen 10458; the same as
  **Space settings → Screens** in the UI). SETUP step 4 now offers that route.
- **Step 5.** As written: project, status, the three presets with Contract value, Party Name and
  Legal reviewer mapped. Vendor contract review 14 checks, NDA 6, Employment contract 6.
- **Step 6, seeder fix.** The new space's contract review form requires _Priority_ (and Contract
  Name, Type, Department); CLSD's does not. The seeder filled Priority with a bare id and the
  request API refused it with an empty error list. `filler` now sends priority and single-choice
  values as `{ id }`, preferring Medium. Second run: LREH-1 to LREH-5 raised, LREH-4 and LREH-5
  closed as Declined through _In Review By Legal_ (the new workflow has no readiness gate),
  LREH-5 linked to LREH-1, playbook page and the three Assets vendors reused.
- **Step 7, results (run by hand):** LREH-1 **Needs attention (7)**: quote missing, finance
  approval, `[VENDOR]` in Draft_v3 ¶14, Globex named in Draft_v4 (LREH-2's counterparty),
  150,000 vs 120,000, earlier NDA declined, linked work declined; approval-by-requester N/A;
  earlier requests with Acme Ltd as information. LREH-2 **Ready for review** (6 of 6). LREH-3
  **Needs attention (2)**: nobody reviewing, due date passed. All three match SETUP step 7.
- **Not covered:** the optional playbook and Assets checks (not added to the preset), the
  readiness gate on the new workflow, and what Assets or Confluence return to an app without
  access (T133's open question).

## Phase 10 start (14 Dec)

- **T094 freeze review** done early, at fb7efbd: all seven principles pass
  (build/specs/001-scrutineering-check/checklists/freeze-review.md). Two items are still open:
  T100 (the timed install on a clean site) and the full demo rehearsal. If anything other than a
  fix, test, doc or demo asset lands before 18 Dec, run the review again.
- **T102:** script in build/submission/video-script.md, led by the context story and closing on
  the Insights headline. Recording and upload are still to do. Check the two statistics against
  their sources first.
- **T103:** draft in build/submission/devpost.md, with no Teamwork Graph section (T140 not built).
  The install link and video link are placeholders.

## T100 clean-site install test (14 Dec)

Production deploy of version 2.0.0, then the Jira install link on mariahazmir.atlassian.net: a site
with Jira, Service Management, Confluence and Assets, and no spaces. I drove the browser; the
owner signed in, approved the install and ran the seeder.

| Time  | Step                                                                                           |
| ----- | ---------------------------------------------------------------------------------------------- |
| 14:51 | Opened the install link (it asked to sign in first)                                            |
| 14:54 | Installed on Jira                                                                              |
| 15:01 | Steps 3 to 5 done: LEGAL space, NDA and Employment request types, Contract value, three presets |
| 15:08 | First result: LEGAL-1 Needs attention (7), after the owner ran the seeder                      |
| 15:09 | LEGAL-2 Ready for review, LEGAL-3 Needs attention (2)                                          |

All three results match SETUP line for line. About 18 minutes on the clock, including the waits
for the owner's sign-in, approval and seeder run. Install to presets took 10 minutes. SC-005's
"under 10 minutes to a correct result" is not shown by this run; a person doing it alone, without
the hand-offs, should be closer.

Gaps found:

- **The install link was for one product.** It ended in `product=jira`, so SETUP step 2 ("open
  the same link again and choose Confluence") could not work. Fixed with a new link for both
  products (`product=jira&product=confluence`). Opened on mariahazmir, it showed Jira as already
  installed and installed Confluence. SETUP step 1 now installs both, and the steps are
  renumbered 1 to 6.
- **Confluence then worked.** I made a "Contract review playbook" page in the site's LEGAL
  Confluence space and added Playbook unchanged to the vendor rules (version 2, 15 checks). It
  stayed silent while the page was unchanged. After an edit to the page, LEGAL-1 noted that the
  playbook was edited after the rules were saved, still with 7 flags.
- **This site has no resolutions.** Closing in the legal workflow leaves LEGAL-4 and LEGAL-5 in
  Cancelled with no resolution. The engine already reads a done status named like a "not done"
  resolution, so both context flags still showed ("LEGAL-4 is Cancelled"). The seeder said "not
  closed" and told the owner to close them by hand, which was wrong. Fixed: it now reports the
  status and accepts Cancelled.
- **The new-site welcome** sends the first visit to a Jira Software template picker. Going
  straight to a space URL got past it.

The space was created with channel access "Open", the template's default.
