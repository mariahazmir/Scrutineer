# Scrutineer

**Is this legal request ready for a lawyer yet?** Scrutineer answers that inside Jira Service
Management, before the lawyer opens it.

In-house legal teams lose hours to requests that arrive incomplete: no signed quote, no finance
approval, a draft that still says `[VENDOR]`, a schedule the contract mentions but nobody
attached. The lawyer finds out, sends it back, and the clock restarts. Scrutineer checks each
request against the team's own **definition of ready** and says what is missing, who owes it and
how to fix it.

It checks **process, never law**. It reads fields, attachments, approvals, the draft's text and
what the rest of the site already knows about the request, for paperwork problems. It never
judges a clause, gives legal advice or uses an AI model to decide: each check is a written rule,
so the same inputs give the same result.

Built with [Atlassian Forge](https://developer.atlassian.com/platform/forge/) for Codegeist 2026.

## What it does

- **A readiness panel on every legal request.** Ready, or Needs attention with each flag's
  reason, owner (Requester, Preparer, Approver or Reviewer), fix hint and evidence, such as
  `"[VENDOR]" in Draft_v3.docx ¶14`.
- **Definitions of ready per request type**, set up by a Jira admin from presets (NDA, vendor
  contract, employment contract, policy review) or check by check. Every change makes a new
  version, and the panel says when a result was made under older rules.
- **Twenty kinds of check**:
  - **On the request**: document attached, field filled in, approval recorded, reviewer
    assigned, deadline set and not past, latest draft marked final, linked Confluence page
    filled in.
  - **In the Word draft**: no placeholder text left, counterparty name matches, signature block
    present, referenced schedules attached, a request field (such as the contract value)
    matches the draft, and no other deal's names in the draft.
  - **Against the rest of the site**: an earlier request (such as an NDA) resolved, linked work
    still active, approval not recorded by the requester, and the counterparty listed in JSM
    Assets.
  - **Information only, never a flag**: a routing suggestion, history with this counterparty,
    and whether the team's Confluence playbook changed since the rules were saved.
- **Overrides with a note.** A lawyer can accept a flag ("CFO approved by phone"). The name, time
  and note are kept, and re-running the check keeps the override.
- **An automatic check at handoff.** When a request moves into the status the admin picks,
  Scrutineer checks it and adds one internal comment listing what is missing.
- **"Still needed from you" on the customer portal.** The requester sees only what they owe,
  with the fix hints.
- **A readiness gate.** An optional workflow validator that lets a request through to its
  lawyer only when the latest check is Ready for review.
- **A Rovo agent** that answers "Is CLSD-8 ready for review?" and "What does ready mean for an
  NDA?". The same two actions are offered as MCP tools and as a Jira Automation step.
- **Search and insights.** JQL such as `scrutineerState = "attention"`, a lozenge in the issue's
  right-hand column, and 30-day counts by request type and by check, including the share of
  requests caught incomplete at their first check (this site's figure, shown as the headline). Never by person.

## Try it

See **[docs/SETUP.md](docs/SETUP.md)**: install, a legal project, presets and three demo
requests in about 10 minutes. Install it on Confluence too for the page checks.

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
- **Word drafts** are read by a small built-in `.docx` text extractor (`src/docx`), inside the
  app. No outside service is called.
- **UIs**: the issue panel and admin page are Custom UI (React and Atlassian Design System
  components). The portal panel and Automation setup form are UI Kit.
- **Tests**: about 560 unit tests (Vitest), including golden results for the demo requests.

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

- **Scrutineer's own code calls no outside service or AI model.** It runs on Forge and calls
  only the site's own Jira, JSM, Assets and Confluence APIs. Results reach Rovo's models when
  someone asks the agent and, if an admin turns on MCP, the AI client a user connects.
- **Which runs act as whom.**
  - **As the user:** checks from the panel and over MCP, and the agent whenever Rovo passes on
    the user's sign-in.
  - **As the app:** the automatic check at handoff and the Automation step. The agent also
    runs as the app when Rovo gives it no user sign-in, but only after Jira confirms that the
    user can see the request.
  - **Other requests' details:** a run as the app never stores or repeats another request's
    key or details. It says "another request in this project" instead. When a stored result
    names other requests, each viewer sees those details only if Jira lets them see those
    requests.
- **Users see only what they may see.** The portal panel shows nothing to people who cannot see
  the request, and only the items the requester owes to those who can.
- **Little is stored.** Results keep short evidence snippets (at most 200 characters) and
  reasons of at most 400 characters, never whole documents. Linked Confluence pages are
  measured for length and their text is discarded; the playbook page is compared by its edit
  date only. Nothing is deleted automatically yet; that is a known limitation.
- **Privacy mode** stops Scrutineer opening attachments at all. Checks that need the draft's
  text then show N/A, and each result records which kinds of data it read.
- **Insights never count people**, only request types and checks.
- **Permissions requested**: read and write Jira work (to read requests and store the result),
  read and write service requests (approvals and the internal comment), read users (names on
  overrides), read Confluence pages (the linked-page and playbook checks), read Assets objects
  (the "Counterparty in Assets" check) and app storage.

More detail: [PRIVACY.md](PRIVACY.md) (what is read and kept, and for how long),
[TERMS.md](TERMS.md) and [SECURITY.md](SECURITY.md) (how to report a problem).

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

[MIT](LICENSE) for Scrutineer's own code. The Atlassian Design System components, React, fflate,
the Inter font and the Spec Kit files in `build/.specify/` are third-party, under their own
licences: see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
