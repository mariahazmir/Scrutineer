<!--
Sync Impact Report (2.0.0, 2026-12-10)
- Version change: 1.0.0 → 2.0.0 (MAJOR: Principle II redefined)
- Modified principles:
  II. Flag, Never Block → II. Flag by Default. Blocking is allowed only through the optional
  readiness gate an administrator adds to a workflow (spec FR-066)
  I. Process, Never Law: checks may also compare facts recorded elsewhere on the site (other
  requests, linked work, approval actors, page versions, Assets records), never judge them
  legally (spec FR-073 to FR-081)
  IV. Privacy by Default: the app's own code uses only the Atlassian platform; results may reach
  Rovo and, once an administrator turns on MCP, the AI client a user connects, as summaries only
  (spec first assumption, FR-065)
- Modified sections: Platform & Security Constraints. App calls may read other requests in the
  legal project and issues linked to the request for context checks; results never show a person
  details of a request they cannot see (spec FR-082, FR-083)
- Source: build/specs/001-scrutineering-check/decisions-2026-12-10.md, Q2, Q22 and Q33
- Dependent docs updated: spec.md (FR-082 to FR-092, SC-011), plan.md (Constitution Check,
  Complexity Tracking), tasks.md (Phase 9c)
- Deferred TODOs: none

Sync Impact Report (1.0.0, 2026-12-07)
- Version change: (template, unversioned) → 1.0.0
- Principles defined (all new):
  I. Process, Never Law
  II. Flag, Never Block
  III. Deterministic Rules First, AI Explains
  IV. Privacy by Default
  V. Support, Not Surveillance
  VI. Native and Installable in Minutes
  VII. Demo-Reliable Scope Discipline
- Added sections: Platform & Security Constraints; Development Workflow & Quality Gates; Governance
- Removed sections: none
- Templates: plan/spec/tasks templates read this file at runtime; none modified (scope guard).
- Deferred TODOs: none
-->

# Scrutineer Constitution

## Core Principles

### I. Process, Never Law

Scrutineer checks the process around legal work, never the legal content itself.

- Checks MUST be limited to completeness, process steps and mechanical patterns: attachments,
  fields, approvals, reviewers, deadlines, versions, placeholders, name matches and signature
  sections, and facts about the request recorded elsewhere on the site (other requests, linked
  work, who recorded an approval, Confluence page versions and Assets records). A check MAY
  compare these facts but MUST NOT judge what they mean legally.
- No feature, prompt or output MAY judge legal soundness, assess legal risk, interpret clauses,
  or draft or rewrite legal text.
- The Rovo agent MUST decline requests for legal opinions and say that it checks process only.
- Copy and UI MUST NOT claim legal accuracy, "AI contract review" or legal advice.

Rationale: lawyers distrust AI that touches legal judgement. The narrow scope is the product's
main reason to be trusted and what sets it apart.

### II. Flag by Default

Scrutineer informs; humans decide.

- The app MUST NOT revert or perform workflow transitions, assign people, or edit ticket content.
  The only things it writes are its stored results, history, searchable properties and one
  internal summary comment.
- The app MUST NOT block a transition, except through the optional readiness gate. An
  administrator adds the gate to a workflow themselves, and it reads only the stored result.
- Every flag MUST carry a plain-language reason, who owes the fix and a fix hint.
- Every flag MUST be overridable with a required note. Overrides MUST be attributed, timestamped
  and kept in history.

Rationale: tools that block get worked around. A reason on every flag is what makes the result
better than a ticked checkbox. The gate is opt-in, so a team that wants a hard stop can have one
without the app imposing it on everyone.

### III. Deterministic Rules First, AI Explains

The verdict comes from rules. The AI only explains it.

- The check engine MUST be deterministic: the same ticket data, definition and settings MUST
  produce the same outcomes.
- The engine MUST NOT call an LLM to decide any outcome.
- The panel, the automatic trigger, the Rovo action and any MCP tool MUST all call the same engine
  entry point. There MUST be no second implementation of check logic.
- The Rovo agent MUST get its facts only from Scrutineer actions and MUST NOT invent flags.

Rationale: repeatable results earn trust and survive a judge's testing. Agent answers stay
grounded in the same evidence as the panel.

### IV. Privacy by Default

Read as little as possible and keep it inside Atlassian.

- When privacy mode is on, no code path MAY read document text. Content checks MUST report
  Not applicable with the reason "Privacy mode".
- Each result MUST record which kinds of data the run read.
- The app's own code MUST use only the Atlassian platform: app storage and the product APIs.
  It MUST NOT send data to outside services.
- Results MAY reach an AI only through Atlassian's own channels: Rovo, and the MCP tools once a
  site administrator turns them on, which pass results to the AI client a user connects. These
  results MUST be summaries (outcomes, reasons and short evidence), never documents, and the
  README MUST say where results can go.
- Document text MUST NOT be stored. Only check outcomes and short evidence snippets (for example
  the placeholder found) MAY be stored.
- The app MUST request only the permission scopes it needs.

Rationale: legal teams will not adopt a tool their security team cannot approve quickly.

### V. Support, Not Surveillance

Scrutineer is a safety net for preparers, not a scorecard.

- No feature MAY rank, score or report on individual people. Insights MUST be grouped by
  request type and check only.
- The preparer MUST be able to run the check before handing work off.
- Flags MUST name the role that owes the item (Requester, Preparer, Approver, Reviewer) so blame
  falls on the real gap, not the preparer by default.

Rationale: if the daily user feels watched, they work around the tool and the reviewer gets
nothing.

### VI. Native and Installable in Minutes

Scrutineer lives where the business already works.

- The app MUST be a Forge app running inside Jira Service Management, using Forge modules,
  Forge storage and Atlassian Design System components.
- A judge or new team MUST be able to go from install link to a correct result in under 10
  minutes with the written setup steps. Presets MUST exist for common legal request types.
- Definitions of ready MUST be configurable without code. No customer-specific behaviour MAY be
  hardcoded.
- The UI MUST meet basic accessibility: status shown with colour and icon together, and keyboard
  operable.

Rationale: no switching cost is the advantage over standalone legal platforms. The judging rules
require a working, non-hardcoded install.

### VII. Demo-Reliable Scope Discipline

Ship a complete, reliable core rather than a broad, fragile one.

- Work MUST follow the priority order Must → Should → Stretch. No Stretch work starts while a
  Must is incomplete.
- Feature freeze is 2026-12-18. After it, only bug fixes, tests, setup docs and demo assets are
  allowed.
- Submission deadline is 2026-12-22 12:00 PST. The target is to submit by 2026-12-21.
- The demo path MUST NOT depend on behaviour that can be late or vary, such as trigger timing or
  agent wording. The manual run is the reliable path, and automatic results are shown already
  run.
- Each user story MUST be demonstrable on its own before the next one starts.

Rationale: judges score a working end-to-end product (Design, Technical Implementation,
Presentation). A half-built feature costs more than a missing one.

## Platform & Security Constraints

- Runtime: Atlassian Forge (Node.js runtime), TypeScript throughout. The UI uses Custom UI
  (React) with Atlassian Design System components, or UI Kit where it is simpler.
- Required Forge modules: `jira:issuePanel`, `jira:adminPage`, an issue-updated `trigger`,
  `rovo:agent` and `rovo:action`. Optional: `rovo:mcp`.
- Product calls that act for a user (panel, agent actions) MUST respect that user's
  permissions (`asUser`). Calls made as the app (`asApp`, for triggers and Automation) MUST only
  touch the issue that triggered the event, except that context checks MAY read other requests in
  the configured legal project and the issues linked to the request.
- Results MUST NEVER show a person details of a request they cannot see. Results of runs made as
  the app MUST NOT name other requests, and stored results MUST hide named requests the viewer
  cannot see.
- Rovo action payloads MUST stay well under the platform limit (5 MB). Results are summarised,
  never raw documents.
- Forge LLM APIs MUST NOT be used. The AI comes from Rovo.
- Supported document format for content checks: .docx only. Other formats are skipped with a
  reason.

## Development Workflow & Quality Gates

- Source of truth for scope: `build/specs/001-scrutineering-check/spec.md`, which comes from
  `build/scrutineer-spec.md`.
- The check engine MUST be pure, testable logic (inputs → outcomes) with unit tests for every
  check type, including Pass, Flag, Not applicable and edge cases. Engine tests MUST pass before
  any deploy to the demo site.
- The three reference tickets (LEGAL-12, LEGAL-13, LEGAL-14) are the acceptance fixtures. Their
  expected results MUST be covered by automated engine tests and by a manual end-to-end run
  before freeze.
- Before submission: a fresh-site install test following the written setup steps, a timed run
  against the 10-minute target, and a full demo-story rehearsal.
- Commits are small and per task. The public repository holds the Forge app and the setup
  instructions.

## Governance

This constitution overrides other practices for the Scrutineer project. Plans MUST include a
Constitution Check, and any departure from a principle MUST be justified in the plan's
Complexity Tracking table or the plan changed to comply.

Amendments: change this file with a Sync Impact Report, bump the version and update dependent
spec, plan and tasks where they conflict. Versioning follows semantic versioning:

- MAJOR: a principle is removed or redefined.
- MINOR: a principle or section is added or materially expanded.
- PATCH: wording or clarification only.

Compliance: `/speckit-analyze` treats conflicts with this constitution as CRITICAL. The
feature-freeze review on 2026-12-18 re-checks all principles against the built app.

**Version**: 2.0.0 | **Ratified**: 2026-12-07 | **Last Amended**: 2026-12-10
