# Freeze review (T094)

Checked against constitution 2.0.0 on 14 Dec 2026, at commit fb7efbd (app 7.6.0 on the dev site),
including the Phase 9c changes. No feature work is planned between this review and the 18 Dec
freeze. If anything other than a bug fix, test, setup doc or demo asset lands before then, run
this review again.

Result: **pass**, with two items still open (below).

## I. Process, Never Law: pass

- Every check type compares process facts: attachments, fields, approvals, reviewers, deadlines,
  placeholders, name and value matches, other requests, linked work, page edit dates and Assets
  records (`src/engine/checks/`). None reads a clause for meaning.
- The agent refuses legal opinions, risk assessments, clause interpretation and drafting with a
  fixed reply (`src/rovo/prompt/prompt.md` rule 4), and every answer ends with the disclaimer
  the action returns (rule 5).
- Copy: a search of README, SETUP, PRIVACY, TERMS, the UIs, the check texts and manifest.yml for
  "legal advice", "AI contract review", "accura", "guarantee", "review(s) contract" and "risk"
  finds only disclaimers ("does not review legal content or give legal advice") and one admin
  option, "Always suggest: this request type is high risk". That option is the admin's own
  setting for a suggestion check; Scrutineer makes no risk judgement.

## II. Flag by Default: pass

- Every write call in `src/` is one of the allowed ones: the issue property
  `scrutineer.readiness` (`src/adapters/jira.ts` `setIssueProperty`), the internal comment
  (`src/adapters/jsm.ts` `addInternalComment`) and app storage. The other POST calls are reads
  (JQL search, AQL, bulk fetch, permission check). No code calls transitions or sets an
  assignee; searching `src/` for `transitions` and `/assignee` finds nothing.
- The readiness gate (`jira:workflowValidator`, manifest.yml) is a Jira expression that reads
  only the stored `scrutineer.readiness` property. An admin adds it to a workflow themselves.
- Every flag carries a reason, owner and fix hint, and every flag can be overridden with a
  required note kept in history (engine and override tests; T099 V-runs in docs/DEV.md).

## III. Deterministic Rules First, AI Explains: pass

- The panel (`src/resolvers/panel.ts`), the automatic trigger (`src/triggers/onIssueUpdated.ts`),
  the Automation step (`src/automation/action.ts`) and the Rovo and MCP actions
  (`src/rovo/actions.ts`) all call `runCheck` in `src/service/runCheck.ts`. There is no second
  implementation of check logic.
- No LLM is called: searching `src/`, the UIs and package.json for `@forge/llm`, OpenAI,
  Anthropic and chat completions finds nothing.
- The 10× determinism run passed (T099, docs/DEV.md).

## IV. Privacy by Default: pass

- With privacy mode on, `buildSnapshot` never asks for documents
  (`src/service/snapshot.ts`: `wantDocuments = !settings.privacyMode && …`), and the document
  checks report N/A with the privacy reason (`src/engine/checks/documents.ts`).
- Each result records `dataRead` (`src/engine/types.ts`).
- No outside service: manifest.yml has no `external` egress, and `src/` makes no `fetch` or
  HTTP calls other than Forge product requests.
- README's Privacy section says where results can go (Rovo, and MCP once an admin turns it on)
  and that only summaries and short evidence are stored.
- Scopes: read and write Jira work, read and write service desk requests, app storage, read Jira
  users, read Confluence pages and read Assets objects. Each one has a comment in manifest.yml
  saying which feature needs it.

## V. Support, Not Surveillance: pass

- Insights are counted by request type and check only (`src/contracts/admin.ts`: "never by
  person"). README says the same.
- The preparer can run the check from the panel before handing off, and each flag names the role
  that owes it.

## VI. Native and Installable in Minutes: pass, one item open

- Forge modules: `jira:issuePanel`, `jira:issueContext`, `jira:adminPage`, `jira:workflowValidator`,
  `jira:entityProperty`, `trigger`, `rovo:agent`, `rovo:mcp`, `automation:actionProvider` and
  `action`. The UIs use Atlassian Design System components.
- Presets exist for Vendor contract review, NDA, Employment contract and Policy review.
- No hardcoded customer behaviour: the only `customfield_` in `src/` and `ui/` is a comment. The
  Request Type field is found by its schema at run time (`src/adapters/context.ts`
  `requestTypeFieldId`).
- The T038 dev seed is gone: there is no `src/dev/` folder and no web trigger in manifest.yml.
- Accessibility pass done (T097).
- **Open: T100.** The under-10-minutes claim is not yet timed on a clean site. The T135
  rehearsal on a new project (docs/DEV.md) matched SETUP step 7, and SETUP steps 3 and 4 were
  fixed from it.

## VII. Demo-Reliable Scope Discipline: pass

- Phase 9 stretch work followed the Must and Should stories. T140 was not built after the T139
  spike found nothing useful.
- The demo path is the manual run in the panel; SETUP step 7 and the T135 rehearsal use it.
- Freeze 18 Dec and submission target 21 Dec are unchanged.

## Platform and quality gates

- Acceptance fixtures: LEGAL-12, 13 and 14 are covered by engine tests
  (`tests/unit/engine/golden.test.ts` and `tests/fixtures/legal-12.json`) and by the manual
  end-to-end runs (T099 on CLSD, T135 on LREH).
- Tests: 43 files, 582 tests passing at fb7efbd.
- Runs as the app read other requests only in the legal project and issues linked to the
  request, and never name them (T124 to T126).
- **Open:** the full demo-story rehearsal and the fresh-site install test (T100) are still to do
  before submission.
