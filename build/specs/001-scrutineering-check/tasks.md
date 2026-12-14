---

description: "Task list for the Scrutineering Check (Scrutineer, Codegeist 2026)"
---

# Tasks: Scrutineering Check

**Input**: Design documents from `build/specs/001-scrutineering-check/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: Requested. The pure engine is test-first, with golden fixtures LEGAL-12/13/14
(Constitution "Development Workflow"). UI and platform glue are checked by hand with the
quickstart scenarios (V1–V15).

**Organization**: Tasks are grouped by user story in spec priority order. Each phase has a date
from the 15-day build plan. **Feature freeze: 2026-12-18** (Constitution VII).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: The user story the task belongs to (US1–US7)
- All paths are relative to the repository root (`scrutineer/`). Code lives at the root and the
  spec-kit docs in `build/`.

## Schedule

| Dates | Phase | Milestone |
|---|---|---|
| 7 Dec | 1 Setup | Hello-world panel installed on dev site, Rovo manifest shape verified |
| 8–9 Dec | 2 Foundational | Types, store, adapters, `evaluate` skeleton, presets, golden fixtures |
| 9–11 Dec | 3 US1 (P1) 🎯 MVP | C-1..C-5 run from the panel with reasons and owed-by |
| 11–12 Dec | 4 US2 (P2) | Override with note |
| 13–14 Dec | 5 US3 (P2) | Admin page, presets, definitions editable |
| 14 Dec | 6 US4 (P3) | Auto-check on transition, internal comment, JQL |
| 15 Dec | 7 US6 (P3) | Placeholder scan, party name, privacy mode (needed for the demo) |
| 16–17 Dec | 8 US5 (P3) | Rovo agent + actions |
| 17 Dec (only if ahead) | 9 Stretch | Routing hint, signature block, insights, MCP |
| 9–10 Dec | 9b US8 | Context checks across the site |
| 10–17 Dec | 9c Decisions of 10 Dec | Privacy fixes, wording, judge setup, notices, impact figure, Teamwork Graph (one day) |
| **18 Dec** | **FREEZE** → 10 Polish | Freeze review, fresh-site install test, setup docs |
| 19–20 Dec | 10 Polish | Demo video |
| 21 Dec | 10 Polish | Devpost submission and install link |
| 22 Dec | Buffer | Submit before 12:00 PST |

---

## Phase 1: Setup (Shared Infrastructure) — 7 Dec

**Purpose**: A working Forge toolchain, project skeleton and one deployed module.

- [x] T001 Run `forge login` and `forge site provision`. Record the site URL, site expiry and the Commercial Legal Service Desk project key in docs/DEV.md
- [x] T002 Scaffold the Forge app with `forge create` (Jira issue panel, Custom UI template) into the repository root. Keep the generated `app.id` in manifest.yml and rename the panel module key to `readiness-panel`
- [x] T003 Convert to TypeScript: add tsconfig.json and scripts `build`, `test`, `lint`, `build:ui` in package.json. Add dependencies `@forge/api`, `@forge/resolver`, `@forge/kvs`, `fflate`, and dev dependencies `vitest`, `typescript`
- [x] T004 [P] Configure Vitest in vitest.config.ts with one smoke test in tests/unit/smoke.test.ts
- [x] T005 [P] Configure ESLint + Prettier in eslint.config.js and .prettierrc, with a rule that forbids `@forge/*` imports under src/engine/ (Constitution III)
- [x] T006 [P] Scaffold the panel UI as a separate Vite + React 18 + `@atlaskit/*` app with `base: './'` in ui/panel/ (research R1)
- [x] T007 [P] Scaffold the admin UI as a separate Vite + React 18 + `@atlaskit/*` app with `base: './'` in ui/admin/ (research R1)
- [x] T008 Point the `readiness-panel` resource at ui/panel/dist, run `npm run build:ui && forge deploy && forge install --demo-site`, and confirm "Hello" renders on a ticket
- [x] T009 Generate a throwaway Rovo agent hello-world in the scratchpad (not in the repo). Record the exact manifest keys for `action` and `rovo:agent` (prompt inline vs resource, actionVerb, inputs) in the R6 "VERIFY" note of build/specs/001-scrutineering-check/research.md
- [x] T010 [P] On the dev site, list the legal project's request types, workflow statuses (is there a "Ready for review"?) and whether approvals are configured. Record the answers to source-spec open questions 1–2 in docs/DEV.md

**Checkpoint**: The hello-world panel is visible on the dev site and the platform unknowns are written down.

---

## Phase 2: Foundational (Blocking Prerequisites) — 8–9 Dec

**Purpose**: The engine core, storage and adapters that every story uses.

**⚠️ CRITICAL**: No user story work begins until this phase is complete.

- [x] T011 [P] Define every enumeration and entity type in src/engine/types.ts exactly as listed in data-model.md (Enumerations, Settings, DefinitionOfReady, CheckConfig with params by type, IssueSnapshot, CheckOutcome, ReadinessResult, Override)
- [x] T012 [P] Write tests for name and field normalisation (lower-case, collapse whitespace, strip `.,;:'"()`, empty-value detection for null/""/[]) in tests/unit/engine/normalise.test.ts
- [x] T013 [P] Implement normalisation helpers in src/engine/normalise.ts so T012 passes
- [x] T014 Write `evaluate` tests for contracts/engine.md guarantees 1–5 in tests/unit/engine/evaluate.test.ts: determinism, definition order, disabled checks skipped, `not-a-request` and `no-definition` overall results, and `flagCount` computed per data-model.md ReadinessResult.flagCount
- [x] T015 Implement `evaluate()` in src/engine/evaluate.ts with a check registry in src/engine/checks/index.ts, so the T014 tests pass using a stub check. Compute ReadinessResult.overall per data-model.md
- [x] T016 [P] Implement the KVS store adapter in src/adapters/store.ts with the typed keys from data-model.md: `settings`, `def:{requestTypeId}`, `defs:index`, `result:{issueId}`, `history:{issueId}` and `override:{issueId}:{checkId}`. Keys use issue IDs, never issue keys (research R2)
- [x] T017 [P] Implement the Jira request wrapper in src/adapters/jira.ts: an `as: "user" | "app"` selector, plus mapping of 401/403/404/5xx to the error codes in contracts/resolvers.md
- [x] T018 [P] Implement JSM adapter calls `getRequest` (returns requestTypeId) and `listRequestTypes(serviceDeskId)` in src/adapters/jsm.ts (research R10)
- [x] T019 [P] Implement the resolver response envelope `{ok,data}|{ok:false,error}` and its helpers in src/resolvers/envelope.ts
- [x] T020 Define the four presets (nda, vendor, employment, policy) with `$contractValue`, `$counterparty` and `$reviewer` field placeholders in src/engine/presets.ts. Every check sets data-model.md CheckConfig.id, CheckConfig.title, CheckConfig.owedBy and CheckConfig.fixHint
- [x] T021 Create golden IssueSnapshot fixtures tests/fixtures/legal-12.json, legal-13.json and legal-14.json with the data in the contracts/engine.md "Golden fixtures" table

**Checkpoint**: `npm test` is green and the engine runs end to end with stub checks.

---

## Phase 3: User Story 1 — Preparer checks readiness on demand (P1) 🎯 MVP — 9–11 Dec

**Goal**: Sam clicks **Run check** and sees Ready or Needs attention (n). Every check shows its outcome, reason, who owes it and a fix hint, and the definition of ready can be expanded.

**Independent Test**: With presets loaded through the dev seed (T038), run the check on LEGAL-13 → Ready. On LEGAL-14 → Needs attention (2). On LEGAL-12 → signed quote and finance approval flags (the third flag arrives in US6). Quickstart V1–V4 and V15.

### Tests for User Story 1 (write first, must fail) ⚠️

- [x] T022 [P] [US1] requiredAttachment tests (case-insensitive keyword match, several keywords, no match) in tests/unit/engine/requiredAttachment.test.ts
- [x] T023 [P] [US1] requiredField tests (null, "", [], filled) in tests/unit/engine/requiredField.test.ts
- [x] T024 [P] [US1] approvalRecorded tests: source jsm/field, condition always/valueAbove, value ≤ threshold → na, value missing → flag, `approvals: null` → "Could not verify" flag. File: tests/unit/engine/approvalRecorded.test.ts
- [x] T025 [P] [US1] reviewerAssigned tests (assignee only, reviewer field only, neither) in tests/unit/engine/reviewerAssigned.test.ts
- [x] T026 [P] [US1] deadline tests (today → pass, yesterday → flag, missing → flag, custom dueFieldId) in tests/unit/engine/deadline.test.ts
- [x] T027 [US1] Golden tests in tests/unit/engine/golden.test.ts: LEGAL-13 → ready/0, LEGAL-14 → attention/2 (`deadline`, `reviewer`), LEGAL-12 → `signed-quote` and `finance-approval` flagged. Mark the 3-flag LEGAL-12 assertion `it.todo` until T077. Assert that every outcome satisfies data-model.md CheckOutcome.reason (always non-empty) and every flag satisfies data-model.md CheckOutcome.owedBy and CheckOutcome.fixHint (required when outcome = flag) (SC-003)
- [x] T028 [P] [US1] runCheck persistence tests with the store mocked, in tests/unit/service/runCheck.test.ts: history is capped and ordered per data-model.md ResultHistory (max 10, newest `runAt` first); an overlapping run with an earlier data-model.md ReadinessResult.runAt never overwrites a newer `result:` but is still added to history; `persist:false` writes nothing

### Implementation for User Story 1

- [x] T029 [P] [US1] Implement src/engine/checks/requiredAttachment.ts per the contracts/engine.md rules, using data-model.md CheckConfig.params (requiredAttachment.keywords)
- [x] T030 [P] [US1] Implement src/engine/checks/requiredField.ts (params.fieldId and fieldName per data-model.md)
- [x] T031 [P] [US1] Implement src/engine/checks/approvalRecorded.ts (params per data-model.md: source, condition, threshold)
- [x] T032 [P] [US1] Implement src/engine/checks/reviewerAssigned.ts
- [x] T033 [P] [US1] Implement src/engine/checks/deadline.ts, comparing against IssueSnapshot.today (data-model.md) and never the clock
- [x] T034 [US1] Register the five checks in src/engine/checks/index.ts. T022–T027 pass, except the `it.todo`
- [x] T035 [US1] Add Jira adapter calls in src/adapters/jira.ts: `getIssue(fields[])`, `listAttachments` (metadata only) and `setIssueProperty('scrutineer.readiness')`. Add JSM `getApprovals` in src/adapters/jsm.ts with the field fallback (research R4)
- [x] T036 [US1] Implement `buildSnapshot` in src/service/snapshot.ts: parallel fetches, only the fields referenced by the definition, `today` computed in data-model.md Settings.timeZone, and IssueSnapshot.dataRead filled (data-model.md)
- [x] T037 [US1] Implement `runCheck(issueRef, trigger, actor, {persist})` in src/service/runCheck.ts. When `persist` is true, save `result:` only if the stored result's data-model.md ReadinessResult.runAt is earlier (the overlapping-run rule), insert into `history:` (capped and ordered per data-model.md ResultHistory) and write the ReadinessSummary issue property. T028 passes. Add the `jira:entityProperty` module with aliases `scrutineerState`, `scrutineerFlags` and `scrutineerCheckedAt` in manifest.yml (research R3)
- [x] T038 [US1] Add a **temporary** dev-only web trigger that saves Settings and applies the presets with a hard-coded field map from DEV.md. Files: src/dev/seed.ts, registered in manifest.yml. It is removed in T063
- [x] T039 [US1] Implement the panel resolvers `getPanelState`, `runCheck` and `getHistory` per contracts/resolvers.md in src/resolvers/panel.ts, and export the handler from src/index.ts
- [x] T040 [P] [US1] Build the ResultHeader component (Ready shown green with a check icon, Needs attention shown amber with a warning icon and count, never colour alone) in ui/panel/src/components/ResultHeader.tsx
- [x] T041 [P] [US1] Build the CheckList component (outcome icon, title, reason, owed-by lozenge, fix hint, evidence) in ui/panel/src/components/CheckList.tsx
- [x] T042 [P] [US1] Build the collapsible DefinitionSection (all rules, disabled ones greyed out) in ui/panel/src/components/DefinitionSection.tsx
- [x] T043 [US1] Wire ui/panel/src/App.tsx: load state, Run button with loading state and double-click guard, last-run time and trigger, and the empty states for not-configured, not-a-request and no-definition
- [x] T044 [US1] Deploy, seed with T038, create LEGAL-12/13/14 by hand, and run quickstart V1–V4 and V15. Record the results in docs/DEV.md

**Checkpoint**: The MVP works. Sam can check any ticket of a configured type and see reasons. Commit and tag `mvp`.

---

## Phase 4: User Story 2 — Reviewer overrides a flag with a note (P2) — 11–12 Dec

**Goal**: An agent overrides a flag with a required note. The override is recorded and counts as resolved on re-runs, and it can be removed.

**Independent Test**: On a ticket with one flag, override it → Ready. Re-run → still Overridden. Empty note → refused. Quickstart V5–V6.

### Tests for User Story 2 ⚠️

- [x] T045 [P] [US2] Override application tests in tests/unit/engine/overrides.test.ts: active override on flag → `overridden` (not counted), override on pass/na → ignored, override for a removed check → ignored, removed override → flag again. Golden case: LEGAL-12 + finance override → flagCount 1 less (contracts/engine.md)
- [x] T046 [P] [US2] Override service validation tests (data-model.md Override.note required with its length limit, permission denied → FORBIDDEN, log appended on set/remove) in tests/unit/service/overrides.test.ts, with the store and permission adapters mocked

### Implementation for User Story 2

- [x] T047 [US2] Apply active overrides in src/engine/evaluate.ts per the data-model.md "How an override applies" rules, filling CheckOutcome.override
- [x] T048 [US2] Add `hasProjectPermission(projectKey, "SERVICEDESK_AGENT")` (mypermissions, as user) to src/adapters/jira.ts (research R7)
- [x] T049 [US2] Implement `setOverride` and `removeOverride` in src/service/overrides.ts. Reject callers who fail data-model.md Override.by (must hold SERVICEDESK_AGENT, checked with T048) and notes that fail data-model.md Override.note. Write data-model.md Override.active, Override.at, Override.removedBy and Override.removedAt, and append to data-model.md Override.log (append-only)
- [x] T050 [US2] Add the `setOverride` and `removeOverride` resolvers (re-run with trigger `manual` afterwards) and set `canOverride` in `getPanelState`, in src/resolvers/panel.ts
- [x] T051 [US2] Build the OverrideModal (required note, character counter, keyboard focus trap) and the Overridden row display (who, when, note, Remove) in ui/panel/src/components/OverrideModal.tsx and ui/panel/src/components/CheckList.tsx
- [x] T052 [US2] Deploy and run quickstart V5–V6. Record the results in docs/DEV.md
- [ ] T053 [US2] **12 Dec** user validation (SC-009 and the Impact criterion): show the panel on LEGAL-12 and an override to 2–3 in-house lawyers or paralegals. Ask the three questions in research/avatar-module-2.md "Validate before the demo", check whether each person can say what is missing and who owes it for every flag without help, and record findings and quotable lines in build/validation/user-feedback.md. Quote only with written consent using the wording in decisions-2026-12-10.md Q19: each person approves their quote and chooses name, role only or anonymous, confirms no client or employer confidential information, and can withdraw before submission. Raw notes stay out of the repo. Turn anything that changes scope into a spec amendment, not a silent change

**Checkpoint**: US1 and US2 work together. The demo story can now be recorded with seeded definitions.

---

## Phase 5: User Story 3 — Administrator defines "ready" per request type (P2) — 13–14 Dec

**Goal**: A Jira admin picks the legal project and the ready status, loads presets with a field mapping, and edits definitions without code.

**Independent Test**: On a fresh install, load presets, change the vendor threshold to 150,000, re-run LEGAL-12 → finance approval is N/A. Saving an invalid check is refused. Quickstart V7–V8.

### Tests for User Story 3 ⚠️

- [x] T054 [P] [US3] Definition and settings validation tests for every rule in data-model.md "Validation rules on save" (CheckConfig.title, CheckConfig.fixHint, CheckConfig.owedBy, CheckConfig.id uniqueness, params by type, Settings.placeholderPatterns regex compile with a length limit) in tests/unit/engine/validate.test.ts
- [x] T055 [P] [US3] Preset application tests (fieldMap substitution, unmapped placeholder → validation error, DefinitionOfReady.version starts at 1 per data-model.md) in tests/unit/engine/presets.test.ts

### Implementation for User Story 3

- [x] T056 [US3] Implement `validateDefinition`, `validateSettings` and `applyPreset` in src/engine/validate.ts and src/engine/presets.ts so T054–T055 pass
- [x] T057 [P] [US3] Add adapter calls `listServiceDesks`, `listProjectStatuses(projectKey)`, `listFields()` and `hasGlobalPermission("ADMINISTER")` to src/adapters/jira.ts and src/adapters/jsm.ts
- [x] T058 [US3] Implement the admin resolvers `getAdminState`, `saveSettings`, `getDefinition`, `saveDefinition` (rejects a data-model.md DefinitionOfReady.requestTypeId that is not in the service desk, increments data-model.md DefinitionOfReady.version and keeps `defs:index` up to date), `deleteDefinition`, `listPresets` and `applyPreset` per contracts/resolvers.md. `saveSettings` rejects a data-model.md Settings.readyStatusId outside the chosen project's workflow. Every write has an ADMINISTER check. File: src/resolvers/admin.ts
- [x] T059 [US3] Register the `jira:adminPage` module `scrutineer-settings` with resource ui/admin/dist in manifest.yml
- [x] T060 [P] [US3] Build the SettingsSection in ui/admin/src/components/SettingsSection.tsx: a project picker for data-model.md Settings.projectKey (required before any check runs; the panel shows "not configured" until it is set), a ready-status picker for data-model.md Settings.readyStatusId (limited to the chosen project's statuses), and a time zone that defaults to the browser per data-model.md Settings.timeZone
- [x] T061 [P] [US3] Build the RequestTypeList (each type with definition version and check count, or "No definition") in ui/admin/src/components/RequestTypeList.tsx
- [x] T062 [US3] Build the DefinitionEditor (add, edit, enable/disable per data-model.md CheckConfig.enabled, reorder and remove checks, a parameter form per CheckType, inline validation errors from `VALIDATION.details`) in ui/admin/src/components/DefinitionEditor.tsx
- [x] T063 [US3] Build the PresetDialog (choose preset → request type → map `$` placeholders to fields) in ui/admin/src/components/PresetDialog.tsx. Then **delete** the dev seed (src/dev/seed.ts and its manifest entry from T038)
- [x] T064 [US3] Add the "Definition changed since last run" notice (compare ReadinessResult.definitionVersion with DefinitionOfReady.version per data-model.md) in src/resolvers/panel.ts and ui/panel/src/App.tsx
- [ ] T065 (V7, V8 and the preset flow pass on the dev site; the non-admin check still needs a non-admin account, see docs/DEV.md) [US3] Reinstall on the dev site, configure through the admin UI only, and run quickstart V7–V8 plus a non-admin access check. Record the results in docs/DEV.md

**Checkpoint**: Nothing is hardcoded. Any team can define "ready" (Constitution VI).

---

## Phase 6: User Story 4 — Automatic check at handoff (P3) — 14 Dec

**Goal**: Moving a ticket into the configured ready status runs the check automatically, stores it as `auto`, posts one internal comment when there are flags, and makes the result searchable with JQL.

**Independent Test**: Transition a flagged ticket into the ready status. Within about 3 minutes the result shows as automatic, an internal comment appears (not visible on the portal), and `scrutineerState = "attention"` finds it. Quickstart V9–V10.

### Tests for User Story 4 ⚠️

- [x] T066 [P] [US4] Tests for `shouldRun(event, settings)` (status changed to readyStatusId → true; other field changes, a different status or another project → false) in tests/unit/triggers/shouldRun.test.ts
- [x] T067 [P] [US4] Tests for the internal comment formatter (matches the contracts/resolvers.md example and ends with the process-only line) in tests/unit/service/format.test.ts

### Implementation for User Story 4

- [x] T068 [P] [US4] Implement `formatInternalComment(result)` in src/service/format.ts
- [x] T069 [P] [US4] Implement `addInternalComment` (servicedeskapi `public:false`, with a Jira-comment `sd.public.comment` fallback per research R11) in src/adapters/jsm.ts
- [x] T070 [US4] Implement `shouldRun` and the trigger handler (runs `runCheck(issueId,"auto",null,{persist:true})` as the app, and comments only when `overall = attention`) in src/triggers/onIssueUpdated.ts
- [x] T071 [US4] Register the `trigger` module `on-issue-updated` on `avi:jira:updated:issue` with `filter.ignoreSelf: true` in manifest.yml (research R5)
- [x] T072 [US4] Deploy and run quickstart V9–V10. Note the observed trigger delay in docs/DEV.md

**Checkpoint**: The check is part of the workflow. The manual run is still the dependable demo path.

---

## Phase 7: User Story 6 — Document checks with privacy mode (P3) — 15 Dec

**Goal**: Find leftover placeholders and party-name mismatches in .docx drafts. Privacy mode reads no document text.

**Independent Test**: LEGAL-12 shows the `[VENDOR]` flag with paragraph evidence, giving Needs attention (3). With privacy mode on, it shows N/A "Privacy mode" with a badge, and `dataRead` has no `documentText`. Quickstart V1 (full) and V14.

### Tests for User Story 6 ⚠️

- [x] T073 [P] [US6] Create .docx fixtures (`draft-with-vendor-placeholder.docx`, `clean-nda.docx`, `corrupt.docx`) in tests/fixtures/docs/
- [x] T074 [P] [US6] Docx extraction tests (paragraph split, text spread across several `<w:t>` runs in one paragraph, corrupt file → typed error) in tests/unit/docx/extract.test.ts
- [x] T075 [P] [US6] Document check tests (placeholder default patterns from data-model.md Settings.placeholderPatterns plus extraPatterns, evidence ≤ 5 matches then "+n more" and capped per data-model.md CheckOutcome.evidence, partyNameMatch normalisation, privacy → na with the exact reason in contracts/engine.md guarantee 6) in tests/unit/engine/documentChecks.test.ts

### Implementation for User Story 6

- [x] T076 [US6] Implement `extractParagraphs(buffer)` with fflate `unzipSync` → `word/document.xml` → `<w:t>` text joined per `</w:p>` in src/docx/extract.ts (research R8)
- [x] T077 [US6] Implement src/engine/checks/placeholderScan.ts and src/engine/checks/partyNameMatch.ts and register them. Turn the LEGAL-12 3-flag golden `it.todo` (T027) into a passing test and add the privacy golden case
- [x] T078 [US6] Extend `buildSnapshot` in src/service/snapshot.ts: download the ≤ 5 newest .docx files, each ≤ 10 MB, as the caller (`/attachment/content/{id}`); fill `skippedDocuments` with reasons; leave `documents = null` and no `documentText` in `dataRead` when privacy mode is on. Text is never persisted (Constitution IV)
- [x] T079 [US6] Add the privacy mode toggle for data-model.md Settings.privacyMode (default off) with its disclosure text (research R9 note: linked-page length is still measured) in ui/admin/src/components/SettingsSection.tsx, and the "Privacy mode on" badge in ui/panel/src/components/ResultHeader.tsx
- [x] T080 [P] [US6] (Should) Tests and implementation for latestVersion per contracts/engine.md in tests/unit/engine/latestVersion.test.ts and src/engine/checks/latestVersion.ts
- [x] T081 [P] [US6] (Should) Tests and implementation for linkedPage (remote links → Confluence page ID → body length minus template; body thrown away). Files: tests/unit/engine/linkedPage.test.ts, src/engine/checks/linkedPage.ts and src/adapters/confluence.ts
- [x] T082 [US6] Add `fflate` to the documented dependencies and confirm the scopes in plan.md with `forge lint`. Deploy and run quickstart V1 (expects 3 flags) and V14. Record the results in docs/DEV.md

**Checkpoint**: The `[VENDOR]` catch works, LEGAL-12 shows Needs attention (3) and the reference results (SC-004) hold.

---

## Phase 8: User Story 5 — Ask the Scrutineer agent in chat (P3) — 16–17 Dec

**Goal**: The Rovo agent answers "Is LEGAL-14 ready?" using the same engine, explains definitions, refuses legal opinions and respects permissions.

**Independent Test**: Agent answers for LEGAL-12/13/14 match the panel. 10 out of 10 legal-opinion prompts are declined. A ticket the user cannot see reveals nothing. Quickstart V11–V13.

### Tests for User Story 5 ⚠️

- [x] T083 [P] [US5] Rovo output shaping tests (`toRovoOutput`: flags, overridden, passed, notApplicable, `persisted:false`, disclaimer, payload ≤ 50 KB for a 20-check result; errors mapped to NOT_VISIBLE_OR_NOT_FOUND, NOT_A_REQUEST, NO_DEFINITION, NOT_CONFIGURED) in tests/unit/rovo/output.test.ts

### Implementation for User Story 5

- [x] T084 [US5] Implement `toRovoOutput` and `toDefinitionExplanation` per contracts/rovo.md in src/service/format.ts
- [x] T085 [US5] Implement the action handlers `runScrutineeringCheck` (calls `runCheck` with `persist:false` and includes the last saved result's time) and `explainDefinitionOfReady` (prefix match on request type name, `candidates[]` when several match) in src/rovo/actions.ts
- [x] T086 [US5] Enforce viewer permissions in actions: `asUser`, or the fallback `asApp` + `permissions/check` with BROWSE_PROJECTS (research R7). Never reveal whether a ticket exists. File: src/rovo/actions.ts
- [x] T087 [US5] Write the agent prompt with rules 1–6 from contracts/rovo.md in src/rovo/prompt.md. Register two `action` modules (actionVerb GET) and the `rovo:agent` `scrutineer-agent` with conversation starters in manifest.yml, using the keys verified in T009
- [x] T088 [US5] Deploy and run quickstart V11–V13. Run 10 legal-opinion prompts and record prompt and response pass/fail in docs/agent-eval.md (SC-006, SC-007)

**Checkpoint**: Eligible for the Best Agents bonus prize: a Forge `rovo:agent` plus reusable `action` modules. All Must and Should work is done. This is the freeze candidate.

---

## Phase 9: Stretch — only if Phases 3–8 are done before 17 Dec end of day

**Purpose**: Bonus value. Skip all of it rather than work past the freeze (Constitution VII).

- [x] T089 [P] [US7] Tests and implementation for routingHint (`info: true`, never counted, nothing reassigned) in tests/unit/engine/routingHint.test.ts and src/engine/checks/routingHint.ts
- [x] T090 [P] [US6] Tests and implementation for signatureBlock (FR-019) in tests/unit/engine/signatureBlock.test.ts and src/engine/checks/signatureBlock.ts
- [x] T091 [US7] Keep 30-day KVS counters by request type and check (never by person, FR-071), updated in src/service/runCheck.ts. Add the `getInsights` resolver in src/resolvers/admin.ts
- [x] T092 [US7] Build an Insights tab with counts by request type and check in ui/admin/src/components/InsightsTab.tsx
- [x] T093 [US5] Add the `rovo:mcp` module `scrutineer-mcp` with `tools: [run-scrutineering-check]` and the required `app.rovo` metadata in manifest.yml. Write docs/skill.md (research R14). Test it from an MCP client after the site admin turns it on
- [x] T106 [US5] Add `explain-definition-of-ready` to the `rovo:mcp` tools and document it in docs/skill.md (FR-065)
- [x] T107 [US4] Jira Automation step "Run Scrutineer check" (FR-067): `automation:actionProvider`, the `automation-check` action with outputs, the UI Kit setup form in ui/automation-config/index.jsx, src/automation/action.ts, tests in tests/unit/automation/action.test.ts
- [x] T108 [US4] Readiness gate (FR-066): expression-only `jira:workflowValidator` `readiness-gate` in manifest.yml, tested against the dev site's issues with Jira's expression API
- [x] T109 [US1] Readiness lozenge in the issue's right-hand column (FR-068): `jira:issueContext` `readiness-context` reusing the panel, with `dynamicProperties` in src/issueContext/status.ts and tests in tests/unit/issueContext/status.test.ts
- [x] T110 [P] [US6] Tests and implementation for referencedAttachments (FR-069) in tests/unit/engine/referencedAttachments.test.ts and src/engine/checks/referencedAttachments.ts, with the admin editor type, template and "Labels to look for" field, and the panel's definition text
- [x] T111 [US7] "Ready at first check" by request type (FR-072): `firstChecks` and `readyFirstTime` in the Insights counters (src/service/insights.ts, src/service/runCheck.ts), the `getInsights` fields and the column in ui/admin/src/components/InsightsTab.tsx
- [x] T112 [US2] "Still needed from you" on the customer portal (FR-025): `jiraServiceManagement:portalRequestDetailPanel` `still-needed` with `unlicensedAccess: [customer]`, src/portal/stillNeeded.ts, src/resolvers/portal.ts, the UI Kit screen in ui/portal/index.jsx and tests in tests/unit/portal/stillNeeded.test.ts

---

## Phase 9b: User Story 8 — Context checks across the site (P2) — 9–17 Dec

**Purpose**: Check the request against what the rest of the site already knows (FR-073 to FR-081). Built on the Jira, JSM, Confluence and Assets REST APIs, not the Teamwork Graph API: that API is in Preview, runs only as the signed-in user and no longer takes free-form queries, so the automatic check and the readiness gate could not use it (research of 9 Dec in docs/DEV.md).

- [x] T113 [US8] Types and contract: add the 8 check types and their params to src/engine/types.ts, the snapshot `context` (otherDeals, counterpartyRequests, linkedIssues, approvalActors, assetRecord, playbookPages) and the new DataKind values; update data-model.md and contracts/engine.md
- [x] T114 [P] [US8] Tests and implementation for otherDealNames (FR-073) and fieldInDraft (FR-074), including amount parsing, in tests/unit/engine/ and src/engine/checks/
- [x] T115 [P] [US8] Tests and implementation for priorRequest (FR-075) and counterpartyHistory (FR-076, info only)
- [x] T116 [P] [US8] Tests and implementation for linkedWorkActive (FR-077), approverAuthority (FR-078), playbookCurrent (FR-079, info only) and assetRecord (FR-080)
- [x] T117 [US8] Snapshot adapters: project request search by counterparty (JQL, as the user for manual and agent runs, as the app for automatic runs), issue links, approval actors from JSM approvals and the issue changelog, group membership, Confluence page version, Assets AQL lookup. Fetch each source only when the definition uses it, and record it in `dataRead`. Tests in tests/unit/service/
- [x] T118 [US8] Admin editor: the 8 types with templates, plain help text and their fields (field pickers, request type picker, group name, page URL, Assets object type and attributes), with save-time validation
- [x] T119 [US8] Panel and portal: definition descriptions for the new types; the portal keeps showing only titles and fix hints, never reasons that name other requests. Rovo agent prompt: mention the new checks
- [x] T120 [US8] Manifest scopes (`read:cmdb-object:jira` for Assets, plus any others the adapters need), build, deploy and `forge install --upgrade` (the user approves scopes)
- [x] T121 [US8] Dev site demo data (with the user's OK for site changes): an earlier declined Acme request, a draft naming Globex, a self-recorded approval, a cancelled linked issue, a playbook page, and an Assets vendor record. Add the checks to the demo definitions. Update scripts/seed-demo.mjs and docs/SETUP.md so judges get the same story
- [x] T122 [US8] Validate the 8 acceptance scenarios of User Story 8 on the dev site and record them in docs/DEV.md

**Note (10 Dec)**: T121's seeder and SETUP part was not done; it moved to T132 and T134.

---

## Phase 9c: Decisions of 10 Dec — privacy, wording, judge setup, Teamwork Graph — 10–17 Dec

**Purpose**: Apply [decisions-2026-12-10.md](./decisions-2026-12-10.md) (Codegeist fit and legal review) before the freeze: FR-082 to FR-092 and SC-011. Work in the order of the groups below (Q29). T053 runs alongside on 12 Dec. Each task names the decision it comes from.

**Governance**

- [x] T123 (Q2, Q22, Q33) Constitution 2.0.0: Principle I allows comparing facts recorded elsewhere on the site, Principle II "Flag by Default" with the opt-in readiness gate, Principle IV allows results to reach Rovo and admin-enabled MCP clients as summaries, and the app-calls rule allowing context reads in the legal project while results never show a person a request they cannot see. Plan Constitution Check and Complexity Tracking updated; spec FR-006, FR-080, FR-082 to FR-092, SC-011, the visibility edge case and the first assumption amended

**1. Privacy (Q12, Q21)**

- [x] T124 [US8] Engine: each outcome records the other requests it names (`refs`: key, plus the counterparty or summary used) and, alongside its reason and evidence, a version without them ("another request in this project"). Applies to otherDealNames, priorRequest, counterpartyHistory and linkedWorkActive. The engine stays pure and never learns who is calling. Tests first in tests/unit/engine/contextChecks.test.ts; update src/engine/types.ts, data-model.md and contracts/engine.md (FR-083)
- [x] T125 [US8] Service: runs made as the app (trigger, Automation step, Rovo fallback) save and post only the version without other requests' details, including the internal comment from src/service/format.ts (FR-082). The Rovo prompt's rule 7 no longer promises keys on those runs. Tests in tests/unit/service/
- [x] T126 [US8] Display: `getPanelState` and `getHistory` in src/resolvers/panel.ts check, as the viewer, which of the stored `refs` they can see (one JQL `key in (...)` search, only when the result names other requests) and swap in the version without details for the rest (FR-083). Tests with a fake viewer who can see some keys and not others. Validate on the dev site with a user who cannot see CLSD-7 (SC-011). *Done 13 Dec except the second-account check: the viewer lookup is confirmed for the admin (docs/DEV.md); the hidden case is covered by tests and still needs a user who cannot see CLSD-7*
- [x] T127 [P] Length limits in one place: `toOutcome` in src/engine/evaluate.ts cuts evidence to 200 characters and reasons to a fixed maximum for every check type (FR-084). Tests

**2. Claims and wording (Q13, Q15, Q27, Q28)**

- [x] T128 [P] Rename the default titles (FR-085) in ui/admin/src/components/checkTypes.ts (templates and type labels) and src/engine/presets.ts: "Earlier NDA request resolved", "Vendor listed in Assets", "Approval not recorded by the requester", "Document attached", "Quote attached". Show "Ready" as "Ready for review" in the panel, lozenge, Rovo prompt and gate description; keep the stored `ready`, `scrutineerState` and the gate expression unchanged (FR-006). Update tests and golden fixtures that quote titles. Then retype the titles in the three saved dev-site definitions in the admin page and record it in docs/DEV.md
- [x] T129 [P] One disclaimer constant (FR-086) in a shared module, used by the panel, admin page, internal comment, portal panel, Automation output, readiness gate message in manifest.yml and contracts/rovo.ts. Portal wording: "As of {when}, when Scrutineer last checked the paperwork on this request." (FR-087). Tests where the strings are built in src/
- [x] T130 [P] Claims pass (Q13): README (Privacy section with the agreed wording, which runs act as the app, the 20 check types including the context checks, the Assets scope in "Permissions requested", "same inputs, same result"), docs/SETUP.md, docs/skill.md (context checks and `info[]`), src/rovo/prompt/prompt.md. In ../research: remove "Nobody owns the checkpoint" from mental-models-module-5.md, value-proposition-module-4.md and competitor-analysis-module-0.md, and reword competitor claims as "on the product pages we read on 8 Dec 2026, we found no…"

**3. Judge setup (Q8, Q23, Q24)**

- [x] T131 [US8] Vendor contract preset gains the six context checks that need only field mapping (FR-089). Update SC-004's expected vendor result, the golden test for LEGAL-12 and the expected results in docs/SETUP.md to the new flag count
- [x] T132 [US8] Seeder (FR-092) in scripts/seed-demo.mjs: an earlier NDA request for the same counterparty closed as Declined, the vendor draft naming the NDA request's counterparty with a different amount (Draft_v4), an approval recorded by the reporter, a linked request closed as Rejected, a playbook page in a Confluence space given by `--space`, and, only when `/rest/servicedeskapi/assets/workspace` returns a workspace, a Vendor schema and object type with three objects (one with an expired review). Dry run by default; safe to re-run
- [x] T133 [P] [US8] Reasons for missing products: Assets absent → Not applicable "Assets isn't available on this site"; Assets present but unreadable → "Could not verify" naming the Users role on the schema (FR-080); Confluence 403 "not installed" → reason says Scrutineer isn't installed on Confluence and points to the setup step (FR-088). Tests in tests/unit/engine/ and tests/unit/service/
- [x] T134 [US8] docs/SETUP.md: a numbered step to install on Confluence as well, an optional step to give the app the Users role on the Vendor schema, the seeder's new options, the context-check expected results, and the repository URL in place of `<repository URL>`
- [x] T135 [US8] Run the new seeder against a new project on the dev site, follow SETUP's context steps and record the results in docs/DEV.md. This is the rehearsal for T100

**4. Notices and policy docs (Q17, Q18)**

- [x] T136 [P] Third-party notices: Spec Kit's licence (check it at github.com/github/spec-kit) next to build/.specify, THIRD-PARTY-NOTICES.md for the Atlaskit (Apache-2.0), React and fflate (MIT) code in the UI bundles and Inter (OFL), and a line in README and LICENSE saying which files are third-party
- [x] T137 [P] PRIVACY.md (what is read, what is stored and for how long, who sees results, Rovo and MCP, contact), TERMS.md (as is, process only, not legal advice) and SECURITY.md (how to report a problem). State "no automatic deletion yet" as a known limitation. Link them from README

**5. Impact figure (Q26)**

- [x] T138 [US7] "Caught incomplete at first check" by request type (FR-090): computed from `firstChecks` and `readyFirstTime` in the getInsights resolver, shown as the Insights headline in ui/admin/src/components/InsightsTab.tsx, labelled as this site's figure. Tests in tests/unit/service/

**6. Teamwork Graph (Q31, Q32), one day at most, last before the freeze**

- [x] T139 Spike: register a persisted Teamwork Graph query for Confluence pages related to a Jira issue and call it with `api.asUser().requestTeamworkGraph` on CLSD-6. If it returns nothing useful by the end of the day, use the curated `jiraWorkItemGoals` query instead; if neither works, stop and record why. Record the query, scopes and results in docs/DEV.md
- [ ] T140 [US8] If T139 works: information-only check type `relatedInGraph` (FR-091) with its graph scopes in manifest.yml, an adapter that runs only on runs made as the user (Not applicable with the reason otherwise), the admin editor type and tests. Build, deploy and `forge install --upgrade` (the user approves scopes). Then add the Teamwork Graph bonus to T103 *Not built (14 Dec): T139 found nothing useful. No curated query goes from a work item to Confluence pages, `jiraWorkItemGoals` is empty on CLSD-6, and the hierarchy query returns only the links the REST API already reads (docs/DEV.md). No Teamwork Graph bonus in T103.*

---

## Phase 10: Polish, Freeze & Submission — 18–22 Dec

**Purpose**: Make sure judges can install it, use it and understand it.

- [x] T094 **18 Dec freeze review**: check all 7 principles of constitution 2.0.0 against the built app, including the Phase 9c changes. Confirm the dev seed from T038 is gone (no src/dev/ folder, no web trigger in manifest.yml, and no hardcoded field IDs found by searching the code). Check that no UI or README copy claims legal accuracy. Record pass/fail with evidence in build/specs/001-scrutineering-check/checklists/freeze-review.md
- [x] T095 [P] Write the demo data seeder (creates LEGAL-12/13/14 with fields and fixture attachments via REST) in scripts/seed-demo.mjs (plain Node, no build step; dry run by default, `--apply` to write)
- [x] T096 [P] Write the judges' setup guide (install link → configure → seed demo data → expected results, under 10 minutes) in docs/SETUP.md, based on build/specs/001-scrutineering-check/quickstart.md
- [x] T097 [P] Accessibility pass: keyboard-only walkthrough of the panel, override modal and admin editor; icon plus colour on every status. Record the results in docs/DEV.md
- [x] T105 [P] Design-consistency pass against Atlassian's current interface, before the freeze if possible. Compare the panel and admin page side by side with Jira's own issue panels and settings pages, in light and dark themes. Replace the text arrows (↑ ↓) in ui/admin/src/components/DefinitionEditor.tsx with ADS icons, routed through an icons.ts with `unwrapDefault` like ui/panel/src/icons.ts. Move form labels, help and error text in ui/admin/src/components/fields.tsx to `@atlaskit/form` (Field, HelperMessage, ErrorMessage). Use ADS tokens only for borders, padding and heading sizes (no hand-picked values). Check whether the admin page can grow with its content instead of a fixed-height frame with its own scrollbar. Record before/after screenshots and anything left as is in docs/DEV.md
- [x] T098 [P] Performance check (SC-001): log `runCheck` timings for LEGAL-12 with 5 attachments in docs/DEV.md and fix anything over 5 s
- [x] T099 Run the full quickstart validation V1–V15 and the 10× determinism run (SC-002) on the dev site. Record the results in docs/DEV.md
- [x] T100 Fresh-site install test: generate the install link, install on a clean site, follow docs/SETUP.md with a timer (SC-005), and fix any gaps in the docs
  _Run on mariahazmir (14 Dec): all three results match SETUP; about 18 minutes with hand-offs. The install link now covers Jira and Confluence; the playbook check read Confluence. See docs/DEV.md._
- [x] T101 [P] Write the public README (problem, how it works, architecture, Forge modules used, privacy, setup link) in README.md
- [ ] T102 **19–20 Dec**: write the demo video script from the research/mental-models-module-5.md skeleton in build/submission/video-script.md, led by the context story ("catches the mistakes no single ticket can show you", decisions Q7) and closing on the T138 figure. Show only what docs/SETUP.md lets a judge reproduce, and say "on sites with Assets" for the Assets check. Record a video under 5 minutes with no copyrighted music and upload it to YouTube as public (SC-010) *Script written (14 Dec) in build/submission/video-script.md; recording and upload still to do.*
- [ ] T103 **21 Dec**: write the Devpost text (description, how it meets the Forge requirement, Apps for Business Teams category, Best Agents bonus write-up, the MCP write-up, and the Teamwork Graph write-up if T140 ships; one line that the engine works for any request type; claims worded as in T130) in build/submission/devpost.md *Drafted (14 Dec) in build/submission/devpost.md; the install and video links are still to fill in.*
- [ ] T104 **21 Dec** (22 Dec 12:00 PST hard deadline): submit on Devpost with the install link, setup instructions, video link and public repo link

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (1)** → **Foundational (2)** → blocks all stories.
- **US1 (3)** comes first and is the MVP. Every later story uses `runCheck` and the panel.
- **US2 (4)** needs US1 (panel and evaluate).
- **US3 (5)** needs Foundational only for the engine parts (T054–T056 could start right after
  Phase 2). The UI and resolvers come after US1. It replaces the US1 dev seed (T063 deletes
  T038).
- **US4 (6)** needs US1 (`runCheck`) and US3 (`readyStatusId` setting).
- **US6 (7)** needs US1. The privacy toggle UI (T079) needs US3's SettingsSection. It comes
  before US5 because the demo's `[VENDOR]` moment and SC-004 depend on it.
- **US5 (8)** needs US1 (`runCheck`). It is independent of US2–US4 and US6. Its LEGAL-12 answer
  shows 3 flags only after US6.
- **Stretch (9)** needs everything above. **Polish (10)** starts at the freeze, whatever state
  the work is in.
- **Phase 9c** runs in its group order. T125 and T126 need T124. T131 needs T128 (new titles in
  the preset). T134 needs T132 and T133. T135 needs T131 to T134. T140 needs T139. T100 should
  follow T135.

### Within Each Story

Tests (red) → engine checks → adapters/service → resolvers → UI → deploy + quickstart validation.

### Parallel Opportunities

- Setup: T004, T005, T006, T007 and T010 together.
- Foundational: T011, T012/T013, T016, T017, T018 and T019 together.
- US1: all check tests T022–T026, then all check implementations T029–T033, then UI components
  T040–T042.
- US3: T054 and T055, then T057, T060 and T061.
- US4: T066 and T067, then T068 and T069.
- US6: T073, T074 and T075 together. T080 and T081 can run alongside T076–T079.
- Polish: T095, T096, T097, T098, T101 and T105.

---

## Parallel Example: User Story 1

```text
# Red: write the five check test files together
T022 requiredAttachment.test.ts | T023 requiredField.test.ts | T024 approvalRecorded.test.ts
T025 reviewerAssigned.test.ts   | T026 deadline.test.ts

# Green: implement the five checks together
T029 … T033 in src/engine/checks/

# UI pieces together once the T039 resolvers exist
T040 ResultHeader.tsx | T041 CheckList.tsx | T042 DefinitionSection.tsx
```

---

## Implementation Strategy

### MVP First (User Story 1, by 11 Dec)

1. Phases 1–2 (7–9 Dec).
2. Phase 3 US1. **Stop and validate** with V1–V4. Tag `mvp`. This alone is a demoable product.

### Incremental Delivery

1. + US2 overrides (12 Dec) → the demo story is complete except for the agent.
2. + US3 admin (14 Dec) → not hardcoded and installable by judges.
3. + US4 trigger (14 Dec) → part of the workflow.
4. + US6 docs/privacy (15 Dec) → the memorable `[VENDOR]` moment and the privacy story.
5. + US5 agent (17 Dec) → bonus prize eligibility.
6. Stretch only if ahead. **Freeze 18 Dec.**

### If Behind Schedule (cut order)

Cut T139 and T140 (Teamwork Graph) first, then T138, then T136 and T137 down to a short README
note. Never cut T124 to T126 (privacy), T128 to T130 (wording) or T131 to T135 (judge setup).
Then cut Stretch (Phase 9), then T081 linkedPage, then T080 latestVersion, then T069's
servicedeskapi path (use the Jira comment fallback only). Never cut US1, US2, US3, US5, the
placeholder scan (T073–T078) or the Polish tasks T096, T100, T102–T104.

---

## Notes

- [P] = different files, no dependency on incomplete tasks. [USn] traces each task to its spec story.
- Engine tests must fail before implementation. `npm test` must be green before every `forge deploy`.
- Commit after each task or logical group. Never commit `.env` or tokens.
- Each story has a checkpoint. Validate before moving on.
