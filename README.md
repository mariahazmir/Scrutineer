# Scrutineer

**Is this legal request ready for a lawyer yet?** Scrutineer answers that inside Jira Service
Management, before the lawyer opens it.

In-house legal teams lose hours to requests that arrive incomplete: no signed quote, no finance
approval, a draft that still says `[VENDOR]`, a schedule the contract mentions but nobody
attached. The lawyer finds out, sends it back, and the clock restarts. Scrutineer checks each
request against the team's own **definition of ready** and says what is missing, who owes it and
how to fix it.

It checks **process, never law**. It reads fields, attachments, approvals and the draft's text
for paperwork problems. It never judges a clause, gives legal advice or uses an AI model to
decide. The same request always gets the same answer.

Built with [Atlassian Forge](https://developer.atlassian.com/platform/forge/) for Codegeist 2026.

## What it does

- **A readiness panel on every legal request.** Ready, or Needs attention with each flag's
  reason, owner (Requester, Preparer, Approver or Reviewer), fix hint and evidence, such as
  `"[VENDOR]" in Draft_v3.docx ¶14`.
- **Definitions of ready per request type**, set up by a Jira admin from presets (NDA, vendor
  contract, employment contract, policy review) or check by check. Every change makes a new
  version, and the panel says when a result was made under older rules.
- **Twelve kinds of check**: signed document attached, field filled in, approval recorded,
  reviewer assigned, deadline set and not past, final version attached, linked Confluence page
  filled in, no placeholder text left in the draft, counterparty name matches the draft,
  signature block present, referenced schedules attached, and a routing suggestion that is
  information only.
- **Overrides with a note.** A lawyer can accept a flag ("CFO approved by phone"). The name, time
  and note are kept, and re-running the check keeps the override.
- **An automatic check at handoff.** When a request moves into the status the admin picks,
  Scrutineer checks it and adds one internal comment listing what is missing.
- **"Still needed from you" on the customer portal.** The requester sees only what they owe,
  with the fix hints.
- **A readiness gate.** An optional workflow validator that lets a request through to its
  lawyer only when the latest check is Ready.
- **A Rovo agent** that answers "Is CLSD-8 ready for review?" and "What does ready mean for an
  NDA?". The same two actions are offered as MCP tools and as a Jira Automation step.
- **Search and insights.** JQL such as `scrutineerState = "attention"`, a lozenge in the issue's
  right-hand column, and 30-day counts by request type and by check, including the share of
  requests that were ready at their first check. Never by person.

## Try it

See **[docs/SETUP.md](docs/SETUP.md)**: install, a legal project, presets and three demo
requests in about 10 minutes.

## How it is built

```
Jira / JSM / Confluence REST ──▶ snapshot builder ──▶ check engine ──▶ result
        (adapters)              (src/service)      (src/engine,      (issue property,
                                                     pure functions)   history, comment)
                                                          ▲
             panel · admin page · portal · Rovo · MCP · Automation · trigger
```

- **The engine** (`src/engine`) is a set of pure functions: a snapshot of the request and a
  definition of ready go in, a result comes out. No network, clock or randomness, which lint
  enforces. That is what makes every answer repeatable and testable.
- **The service layer** (`src/service`) builds the snapshot with the user's own permissions,
  runs the engine, stores the result and keeps the counts.
- **Word drafts** are read by a small built-in `.docx` text extractor (`src/docx`). Nothing
  leaves Atlassian.
- **UIs**: the issue panel and admin page are Custom UI (React and Atlassian Design System
  components). The portal panel and Automation setup form are UI Kit.
- **Tests**: around 500 unit tests (Vitest), including golden results for the demo requests.

### Forge modules used

| Module                                           | Used for                                                             |
| ------------------------------------------------ | -------------------------------------------------------------------- |
| `jira:issuePanel`                                | The readiness panel                                                  |
| `jira:issueContext`                              | The readiness lozenge in the right-hand column                       |
| `jira:adminPage`                                 | Settings, definitions of ready and Insights                          |
| `jiraServiceManagement:portalRequestDetailPanel` | "Still needed from you" for customers                                |
| `jira:workflowValidator`                         | The optional readiness gate (a Jira expression on the stored result) |
| `jira:entityProperty`                            | JQL search on the stored result                                      |
| `trigger` (`avi:jira:updated:issue`)             | The automatic check at handoff                                       |
| `rovo:agent` and `action`                        | The Scrutineer agent and its two read-only actions                   |
| `rovo:mcp`                                       | The same actions as tools for external AI clients                    |
| `automation:actionProvider`                      | "Run Scrutineer check" as a Jira Automation step                     |
| Forge KVS (`storage:app`)                        | Settings, definitions, results, history and counts                   |

## Privacy

- **Everything stays in Atlassian.** Scrutineer runs on Forge and calls only the site's own
  Jira, JSM and Confluence APIs. No outside services and no AI models.
- **Users see only what they may see.** Checks from the panel, the agent and MCP run with the
  user's own permissions. The portal panel shows nothing to people who cannot see the request.
- **Little is stored.** Results keep short evidence snippets (at most 200 characters), never
  whole documents. Linked Confluence pages are measured for length and the text is discarded.
- **Privacy mode** stops Scrutineer opening attachments at all. Checks that need the draft's
  text then show N/A, and each result records which kinds of data it read.
- **Insights never count people**, only request types and checks.
- **Permissions requested**: read and write Jira work (to read requests and store the result),
  read and write service requests (approvals and the internal comment), read users (names on
  overrides), read Confluence pages (the linked-page check) and app storage.

## Development

```powershell
npm install
npm run install:ui
npm run verify      # typecheck, lint, unit tests
npm run build:ui
forge deploy
```

Developer notes, decisions and the validation log are in [docs/DEV.md](docs/DEV.md). The
specification, plan and tasks are in [build/specs/001-scrutineering-check](build/specs/001-scrutineering-check).

## Licence

[MIT](LICENSE)
