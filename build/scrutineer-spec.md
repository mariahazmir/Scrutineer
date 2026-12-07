# Scrutineer: Product Spec Sheet

Version 0.1, 7 Dec 2026. Codegeist 2026 entry. Deadline: 22 Dec 2026, 12:00pm PST (23 Dec, 4:00am Ningbo time).

## 1. One-liner

Scrutineer checks that legal work is truly ready before a lawyer reviews it. It runs inside Jira Service Management, flags what is missing with a reason, and never judges the law.

**Category:** Apps for Business Teams (legal).
**Bonus prizes targeted:** Best Agents (rovo:agent + rovo:action). Stretch: Best app with Atlassian MCP (rovo:mcp exposing the same action).

## 2. Goals and non-goals

| Goals | Non-goals |
|---|---|
| Catch incomplete legal work at the "Ready for review" handoff | Judge whether a contract is legally sound |
| Explain every flag in plain language | Approve, reject, or block anything automatically |
| Let preparers check before handing off | Rewrite or draft legal text |
| Let admins define "ready" per request type | Score or rank individual people |
| Work with no document reading (privacy mode) | Replace intake tools or a CLM |

## 3. Users

| User | Role in product | Key need |
|---|---|---|
| Sam, paralegal | Prepares work, runs the check, fixes flags | Know what "ready" means before handing off |
| Dana, Senior Counsel | Reviews work, sees result, can override | Open only complete work, trust the result |
| Legal ops / Jira admin | Configures definitions of ready | Set rules per request type without code |

## 4. User stories (MVP)

1. As Sam, I can click **Run Scrutineering Check** on a ticket and see Ready or Needs attention within seconds.
2. As Sam, each flag tells me what is missing and who owes it, for example "Signed quote: owed by Requester".
3. As Dana, when a ticket moves to "Ready for review", the check runs automatically and the result is visible on the ticket.
4. As Dana, I can override a flag with a note, and the override is recorded.
5. As an admin, I can set the definition of ready for each request type.
6. As an admin, I can turn on privacy mode so no document text is read.
7. As any user, I can ask the Scrutineer agent in Rovo chat "Is LEGAL-12 ready for review?" and get the same result with reasons.

## 5. Functional requirements

### 5.1 The Scrutineering Check (core engine)

The check is **deterministic rules first, AI second.** Rules give reliable, repeatable results for the demo and for judges. The Rovo agent explains and answers questions on top of the same results.

| ID | Requirement | Priority |
|---|---|---|
| FR-1 | Run on demand from the issue panel button | Must |
| FR-2 | Run automatically when a ticket transitions to the configured "Ready for review" status | Must |
| FR-3 | Load the definition of ready for the ticket's request type | Must |
| FR-4 | Evaluate each check and return Pass, Flag, or Not applicable, with a reason | Must |
| FR-5 | Overall result: **Ready** if no Flags, else **Needs attention (n)** | Must |
| FR-6 | Store the latest result and history on the issue | Must |
| FR-7 | Add a short internal comment when the auto-check finds flags | Should |
| FR-8 | Write result to an issue property so it is searchable with JQL | Should |

### 5.2 Check catalogue

| ID | Check type | Example rule | Data source | Privacy mode | Priority |
|---|---|---|---|---|---|
| C-1 | Required attachment | "Signed quote" attached, matched by filename keyword | Issue attachments | Yes | Must |
| C-2 | Required field | Contract value, counterparty name, due date filled | Issue fields | Yes | Must |
| C-3 | Approval recorded | Finance approval needed if value > $50,000 | JSM approvals / field | Yes | Must |
| C-4 | Reviewer assigned | Assignee or "Legal reviewer" field set | Issue fields | Yes | Must |
| C-5 | Deadline set and not past | Due date exists and is in the future | Issue fields | Yes | Must |
| C-6 | Latest version | Newest attachment is the one named "final" or latest upload | Attachment metadata | Yes | Should |
| C-7 | Linked Confluence page not empty | Linked page exists and has content beyond template | Confluence API | Yes (length only) | Should |
| C-8 | Placeholder scan | No `[CLIENT NAME]`, `[VENDOR]`, `XX/XX/XXXX`, `TBC` in document text | .docx text | No | Should |
| C-9 | Party name match | Counterparty field matches name in document | .docx text + field | No | Should |
| C-10 | Signature block present | "Signature" or "Signed by" section exists | .docx text | No | Stretch |
| C-11 | Routing hint | Suggest senior reviewer for request types or values marked high risk | Fields + rules | Yes | Stretch |

Each flag carries: check ID, title, reason, **owed by** (Requester, Preparer, Approver, Reviewer), and a fix hint.

### 5.3 Readiness panel (jira:issuePanel)

| ID | Requirement | Priority |
|---|---|---|
| UI-1 | Header showing Ready (green) or Needs attention (amber) with count | Must |
| UI-2 | List of checks with status icon, reason, and "owed by" chip | Must |
| UI-3 | "Run check" button with loading state | Must |
| UI-4 | "Override" per flag, with note, records user and time | Must |
| UI-5 | Collapsible "Definition of ready" section listing all rules for this request type | Must |
| UI-6 | Last checked time and trigger (manual or auto) | Should |
| UI-7 | "Privacy mode on" badge when active | Should |

### 5.4 Admin configuration (jira:adminPage)

| ID | Requirement | Priority |
|---|---|---|
| AD-1 | List request types and their definitions of ready | Must |
| AD-2 | Add, edit, remove checks from the catalogue per request type | Must |
| AD-3 | Choose the "Ready for review" status that triggers auto-check | Must |
| AD-4 | Privacy mode toggle | Should |
| AD-5 | Load preset definitions for common legal request types | Should |

Presets: NDA, Vendor contract review, Employment contract, Policy review.

### 5.5 Rovo agent and action

| ID | Requirement | Priority |
|---|---|---|
| AI-1 | `rovo:action` **run-scrutineering-check**: input issue key, returns structured result | Must |
| AI-2 | `rovo:agent` **Scrutineer**: answers readiness questions using the action, explains flags in plain language | Must |
| AI-3 | Agent prompt forbids legal opinions and says so if asked | Must |
| AI-4 | `rovo:action` **explain-definition-of-ready**: returns rules for a request type | Should |
| AI-5 | `rovo:mcp` exposing run-scrutineering-check as a tool | Stretch |

Sample agent conversation:
> **User:** Is LEGAL-12 ready for review?
> **Scrutineer:** Not yet. 2 items need attention. 1) The signed quote is not attached. It is owed by the requester, Alex from Sales. 2) The draft contains "[VENDOR]" on page 2. Everything else passed. I check process steps only and do not give legal opinions.

### 5.6 Readiness insights (stretch)

| ID | Requirement | Priority |
|---|---|---|
| IN-1 | Count of flags by request type and check, last 30 days | Stretch |
| IN-2 | No per-person breakdowns, by design | Stretch |

## 6. Architecture

```
Jira Service Management (Commercial Legal Service Desk)
 ├─ jira:issuePanel ── Custom UI (React) ── resolver ─┐
 ├─ jira:adminPage ─── Custom UI (React) ── resolver ─┤
 ├─ trigger: avi:jira:updated:issue (status change) ──┤
 └─ Rovo chat ── rovo:agent ── rovo:action ───────────┤
                                                      ▼
                                   Check engine (Forge function)
                                   ├─ Jira REST: issue, fields, approvals, attachments
                                   ├─ Confluence REST: linked page content length
                                   ├─ .docx text extraction (skipped in privacy mode)
                                   └─ Forge storage: definitions, results, overrides
```

### Forge modules

| Module | Key | Purpose |
|---|---|---|
| jira:issuePanel | readiness-panel | Readiness panel on each ticket |
| jira:adminPage | scrutineer-settings | Definitions of ready, privacy mode |
| trigger | on-issue-updated | Auto-run when status becomes "Ready for review" |
| rovo:agent | scrutineer-agent | Chat agent |
| rovo:action | run-scrutineering-check | Shared check for agent and MCP |
| rovo:action | explain-definition-of-ready | Explain rules |
| rovo:mcp (stretch) | scrutineer-mcp | Expose check to external agents |
| function | check-engine, resolvers | Shared logic |

### Data model (Forge storage)

| Entity | Key | Fields |
|---|---|---|
| Definition | `def:{requestTypeId}` | name, readyStatus, checks[] (id, type, params, owedBy, enabled) |
| Settings | `settings` | privacyMode, readyStatusId |
| Result | `result:{issueKey}` | overall, checks[] (id, status, reason, owedBy), runAt, trigger |
| Override | `override:{issueKey}:{checkId}` | userId, note, at |
| History (should) | issue property `scrutineer.history` | last 10 results |

### Tech notes

- Language: TypeScript. UI: Custom UI with React and Atlassian Design System components.
- Trigger events can take up to 3 minutes to arrive. The manual "Run check" button is the reliable path for the demo.
- Rovo actions handle up to 5 MB of data. Keep check payloads small and summarise attachments.
- .docx parsing: unzip and read `word/document.xml` text. PDFs are out of scope for MVP.
- Scopes: read:jira-work, write:jira-work (comments, properties), read:confluence-content.summary, storage:app.
- No Forge LLM calls needed. Rovo provides the AI.

## 7. Non-functional requirements

| Area | Requirement |
|---|---|
| Speed | Manual check returns in under 5 seconds for 5 attachments under 2 MB each |
| Accuracy | Same input always gives the same result (rules are deterministic) |
| Privacy | Privacy mode reads no document text. Data stays in Forge storage on Atlassian |
| Trust | Every flag shows a reason. Nothing is blocked. Overrides are recorded |
| Accessibility | ADS components, colour plus icon for status, keyboard usable |
| Install | Works from an install link on a fresh JSM site with setup steps under 10 minutes |

## 8. Demo data setup

Use the **Commercial Legal Service Desk** in the dev site. Create:

| Ticket | Request type | State | Expected result |
|---|---|---|---|
| LEGAL-12 | Vendor contract review, $120k | No signed quote, "[VENDOR]" in draft, no finance approval | Needs attention (3) |
| LEGAL-13 | NDA | All complete | Ready |
| LEGAL-14 | Employment contract | Deadline in the past, no reviewer | Needs attention (2) |

Demo story: Sam moves LEGAL-12 to review, 3 flags appear, Sam fixes two, Dana overrides the finance approval with a note, the result turns Ready, then Dana asks the agent about LEGAL-14 in Rovo chat.

## 9. Build plan (15 days)

| Dates | Milestone | Done when |
|---|---|---|
| 7-8 Dec | Setup | Forge CLI, hello-world issue panel installed on dev site |
| 9-10 Dec | Check engine v1 | C-1 to C-5 working via manual button, results stored |
| 11-12 Dec | Panel UI | Figma design done, panel built with ADS, override works |
| 13-14 Dec | Admin page + trigger | Definitions editable, auto-check on status change |
| 15-16 Dec | Rovo agent + action | Chat answers "is X ready?" with reasons |
| 17 Dec | Should-haves | Placeholder scan C-8, privacy mode, presets |
| 18 Dec | Feature freeze + testing | Fresh-site install test, bug fixes |
| 19-20 Dec | Demo video | Recorded, edited, under 5 minutes, on YouTube |
| 21 Dec | Submission | Devpost text, install link, setup instructions, bonus write-up |
| 22 Dec | Buffer | Submit before 12:00pm PST |

## 10. Submission checklist

- [ ] Install link generated (Forge distribution, "Start sharing your app")
- [ ] Setup instructions for judges, including demo data steps
- [ ] Demo video under 5 minutes, public on YouTube, no copyrighted music
- [ ] Category: Apps for Business Teams
- [ ] Bonus: Best Agents, with write-up of rovo:agent and rovo:action use
- [ ] Explanation of how it meets the Forge requirement
- [ ] Text description of features
- [ ] Public repo (optional but recommended)

## 11. Risks

| Risk | Mitigation |
|---|---|
| Trigger delay up to 3 minutes | Demo the manual button; auto-check shown with a pre-run ticket |
| Rovo agent behaviour varies | Agent only wraps the deterministic action, so answers stay grounded |
| JSM approvals hard to read via API | Fall back to an "Approval" custom field for MVP |
| .docx parsing edge cases | Keep placeholder scan as "Should"; core works without it |
| Scope creep | Freeze features on 18 Dec |
| Judges see it as a checklist app | Show evidence-based checks, reasons, owed-by, and the agent |

## 12. Open questions

1. Does the dev site's Commercial Legal Service Desk have request types we can reuse, or do we create our own?
2. Can the app read JSM approval status directly, or do we need a field?
3. Solo build or a teammate for the video and design?
4. Publish to Marketplace for the extra bonus, or skip?
