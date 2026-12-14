# Implementation Plan: Scrutineering Check

**Branch**: `001-scrutineering-check` | **Date**: 2026-12-07 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `build/specs/001-scrutineering-check/spec.md`

## Summary

Scrutineer is a Forge app for Jira Service Management that checks legal requests at the
"Ready for review" handoff. A **pure, deterministic check engine** evaluates an in-memory
`IssueSnapshot` against an admin-defined **definition of ready** for the ticket's request type.
It returns Pass, Flag, N/A or Overridden for each check, each with a reason, who owes it and a
fix hint. A thin **service layer** builds the snapshot from Jira, JSM, Confluence and (unless
privacy mode is on) `.docx` text, then saves results in Forge KVS and a JQL-searchable issue
property. The same `runCheck` entry point serves four surfaces: a Custom UI **issue panel**
(manual run and overrides), an issue-updated **trigger** (automatic run and internal comment),
**Rovo actions** used by a **Scrutineer agent**, and, as a stretch, a **rovo:mcp** tool. A
Custom UI **admin page** manages settings, presets and definitions.

## Technical Context

**Language/Version**: TypeScript 5.x on the Forge Node.js runtime (Node 22 locally)

**Primary Dependencies**: `@forge/api`, `@forge/resolver`, `@forge/kvs`, `@forge/bridge`
(UI), React 18 + `@atlaskit/*` (ADS), Vite (UI builds), `fflate` (docx unzip)

**Storage**: Forge KVS (definitions, settings, results, history, overrides). Jira issue property
`scrutineer.readiness`, indexed with `jira:entityProperty` for JQL

**Testing**: Vitest unit tests for the engine, docx extraction and snapshot mapping, with golden
fixtures LEGAL-12/13/14. Manual end-to-end runs on the dev site from [quickstart.md](./quickstart.md)

**Target Platform**: Atlassian Forge, installed on Jira Service Management Cloud (Codegeist dev
site, then judges' sites via the install link)

**Project Type**: Forge app (serverless backend functions + two Custom UI front ends + Rovo
modules)

**Performance Goals**: manual check < 5 s with 5 attachments ≤ 2 MB (SC-001). Panel load
< 1.5 s (reads stored state only)

**Constraints**: deterministic engine, with no LLM in the verdict path. No outside egress.
Privacy mode reads no attachment text. Rovo payloads are far below 5 MB. Nothing is blocked or
transitioned. Feature freeze 2026-12-18, deadline 2026-12-22 12:00 PST

**Scale/Scope**: one legal service project, ≤ ~20 request types, ≤ ~1,000 tickets/month, 20
check types on 10 Dec (17 that can flag, 3 information only; a Teamwork Graph check is planned in
T140), 4 presets

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate | Pre-research | Post-design |
|---|---|---|---|
| I. Process, Never Law | No check reads documents for meaning. The agent prompt refuses legal opinions | ✅ The check catalogue is mechanical only | ✅ [rovo.md](./contracts/rovo.md) prompt rules 4–6. Engine rules are pattern and metadata only |
| II. Flag by Default (2.0.0) | No transitions, assignments or content edits. No blocking except the opt-in readiness gate. Overrides need a note and are audited | ✅ | ✅ The only writes are KVS, the issue property and one internal comment. Override log in [data-model.md](./data-model.md). The gate (FR-066) is in Complexity Tracking |
| III. Deterministic First | A pure engine with one shared entry point. No LLM | ✅ | ✅ `evaluate()` has no I/O or clock ([engine.md](./contracts/engine.md)). The panel, trigger, action and MCP all call `runCheck` |
| IV. Privacy by Default | Privacy mode means no docx reads. `dataRead` is recorded. No egress. No document text stored | ✅ | ✅ The snapshot builder skips the content endpoint. Evidence ≤ 200 chars. Linked-page body is measured, then thrown away (R9, disclosed in the admin UI) |
| V. Support, Not Surveillance | No per-person metrics. Preparer can run the check. Owed-by roles | ✅ | ✅ Insights grouped by request type and check only |
| VI. Native, Installable | Forge + ADS. Presets. Under 10 minutes to set up. Accessible | ✅ | ✅ Presets with field mapping. Colour plus icon. Keyboard-operable ADS components |
| VII. Scope Discipline | Must → Should → Stretch. Freeze 12-18. Demo uses the manual path | ✅ | ✅ Task phases follow story priorities. MCP and insights are last |

**Result**: PASS against constitution 1.0.0 at design time. Two later additions departed from it
and led to the 2.0.0 amendment of 10 Dec; they are justified in Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
build/specs/001-scrutineering-check/
├── spec.md              # Requirements (/speckit-specify)
├── plan.md              # This file (/speckit-plan)
├── research.md          # Phase 0: decisions R1–R15
├── data-model.md        # Phase 1: entities, KVS keys, validation, state
├── quickstart.md        # Phase 1: run + validation scenarios V1–V15
├── contracts/
│   ├── engine.md        # Pure evaluate() contract + golden fixtures
│   ├── resolvers.md     # Custom UI ↔ resolver API, trigger behaviour
│   └── rovo.md          # Rovo actions, agent prompt rules, MCP tool
├── checklists/
│   └── requirements.md  # Spec quality checklist
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root `scrutineer/`; these specs live in its `build/` folder)

```text
scrutineer/
├── manifest.yml                 # modules: jira:issuePanel, jira:adminPage, trigger,
│                                #   jira:entityProperty, action ×2, rovo:agent, (rovo:mcp)
├── package.json  tsconfig.json  vitest.config.ts
├── src/
│   ├── index.ts                 # exports Forge handlers
│   ├── engine/                  # PURE – no @forge imports
│   │   ├── types.ts             # data-model.md shapes
│   │   ├── evaluate.ts          # entry point, override application, overall/flagCount
│   │   ├── normalise.ts         # name/field normalisation helpers
│   │   ├── checks/              # one file per CheckType (requiredAttachment.ts, …)
│   │   ├── presets.ts           # nda, vendor, employment, policy
│   │   └── validate.ts          # definition/settings validation (FR-056)
│   ├── docx/
│   │   └── extract.ts           # fflate unzip → paragraphs (pure, Buffer in)
│   ├── adapters/                # Forge side effects only
│   │   ├── jira.ts              # issue, fields, attachments, remote links, permissions,
│   │   │                        #   comments, issue property
│   │   ├── jsm.ts               # request, request types, approvals
│   │   ├── confluence.ts        # page content length
│   │   └── store.ts             # KVS keys from data-model.md
│   ├── service/
│   │   ├── snapshot.ts          # buildSnapshot(issue, definition, settings, as)
│   │   ├── runCheck.ts          # THE shared entry: snapshot → evaluate → persist?
│   │   ├── overrides.ts
│   │   └── format.ts            # comment text, Rovo output shaping
│   ├── resolvers/
│   │   ├── envelope.ts          # {ok,data}|{ok:false,error} helpers
│   │   ├── panel.ts
│   │   └── admin.ts
│   ├── triggers/
│   │   └── onIssueUpdated.ts
│   ├── rovo/
│   │   ├── actions.ts           # run-scrutineering-check, explain-definition-of-ready
│   │   └── prompt.md            # agent prompt (rules from contracts/rovo.md)
│   └── dev/
│       └── seed.ts              # TEMPORARY dev-only web trigger (T038), deleted in T063
├── ui/
│   ├── panel/                   # Vite + React + ADS → ui/panel/dist
│   │   └── src/{App.tsx, components/}
│   └── admin/                   # Vite + React + ADS → ui/admin/dist
│       └── src/{App.tsx, components/}
├── tests/
│   ├── fixtures/                # legal-12.json, legal-13.json, legal-14.json, docs/*.docx, REST JSON
│   └── unit/
│       ├── engine/              # one file per check, evaluate, golden, overrides, validate, presets
│       ├── service/             # runCheck persistence, overrides, format
│       ├── triggers/            # shouldRun
│       ├── rovo/                # output shaping
│       └── docx/                # extract
├── scripts/
│   └── seed-demo.ts             # creates LEGAL-12/13/14 via REST (should-have)
└── docs/
    ├── DEV.md                   # dev-site facts, validation logs, timings
    ├── agent-eval.md            # legal-opinion refusal prompt set (SC-007)
    ├── SETUP.md                 # judges' install + configuration (<10 min)
    └── skill.md                 # MCP skill description (stretch)
```

User-validation notes live outside the repo in `build/validation/user-feedback.md`. Submission
drafts are kept outside the repo too.

**Structure Decision**: a single Forge app repository. Backend logic is split into a pure
`engine/` (fully unit-tested, no platform dependency), `adapters/` (all platform I/O) and
`service/` (orchestration with one `runCheck`), so all four surfaces share one implementation
(Constitution III). The two Custom UI apps are separate Vite builds because each Forge resource
serves one directory (research R1).

## Key Design Decisions

1. **One `runCheck(issueRef, trigger, actor, { persist })`.** Panel and trigger use
   `persist: true`. Rovo and MCP use `persist: false` (GET semantics, research R6).
2. **The snapshot is fetched in parallel**: issue + request + approvals + attachments list,
   then documents one at a time. Only the fields the definition references are requested.
3. **Overrides are applied inside the engine** from the inputs given, so re-runs give the same
   result (FR-032).
4. **Definition versioning**: results store `definitionVersion`, and the panel compares it to
   show "definition changed since last run".
5. **Presets use field placeholders** (`$contractValue`, `$counterparty`, `$reviewer`), mapped
   at apply time, so presets work on any site (Constitution VI).
6. **Writes after a saved run**: KVS `result:` and `history:`, the issue property, and (only for
   `auto` with flags) one internal comment. The trigger sets `ignoreSelf`, so these writes don't
   loop.

## Forge Scopes (draft; confirm with `forge lint`)

`read:jira-work`, `write:jira-work` (issue property, comment fallback), `read:jira-user`,
`read:servicedesk-request`, `write:servicedesk-request` (internal comment),
`read:request.approval:jira-service-management`, `read:page:confluence` (linked-page length),
`storage:app`.

## Risks & Mitigations (from source spec §11, refined)

| Risk | Mitigation |
|---|---|
| Trigger delay or misfire | Manual run is the demo path. Code-side changelog filter (R5). Automatic results shown already run |
| JSM approvals unreadable | `approvalRecorded.params.source = "field"` fallback (R4) |
| Rovo manifest/verb quirks | GET verbs. Verify against the CLI template on day 1 (R6) |
| `asUser` unavailable in actions | `asApp` + explicit permission check (R7) |
| Entity property not indexed | Object-shaped values. Reinstall workaround documented (R3) |
| Scope creep | Task phases match story priorities. Freeze 2026-12-18 |

## Complexity Tracking

Both rows were departures from constitution 1.0.0. The 2.0.0 amendment of 10 Dec
([decisions-2026-12-10.md](./decisions-2026-12-10.md), Q2 and Q22) now allows them, within the
limits stated.

| Departure | Why it is needed | Simpler alternative rejected because | Limit |
|---|---|---|---|
| Readiness gate blocks a transition (FR-066, T108), against 1.0.0 Principle II "MUST NOT block" | Teams that want a hard stop before a lawyer takes a request get one, and it shows the result inside the workflow | Removing the gate deletes a built, working feature before freeze; flagging alone is already the default | Opt-in: an administrator adds it to a workflow. It reads only the stored result and never runs a check |
| App-identity runs read other requests in the project (FR-073 to FR-077, T117), against 1.0.0 "asApp MUST only touch the issue that triggered the event" | Context checks compare the request with other requests; the automatic check and Automation step run as the app | Skipping context checks on app runs leaves the handoff check without the product's strongest checks | Only the configured legal project and issues linked to the request. App-run results never name other requests (FR-082); stored results hide requests the viewer cannot see (FR-083) |
