# Devpost submission text (T103)

Draft, 14 Dec 2026, revised after a cross-check with the market research (research/ modules 0–5
and the 8 Dec competitor update). Fill in the links before submitting (T104).

- **Claims:** follow the T130 wording. Don't add numbers that aren't in the repo or a cited
  source.
- **Before submitting, check:**
  - the Williams Racing line is confirmed (title partner since 11 Feb 2025);
  - the F1 in Schools line (keep it only if you want your own background in the story).

**Links:**

- **Install link:** [Install Scrutineer on Jira and Confluence](https://developer.atlassian.com/console/install/75d391fc-a296-4f17-a6e6-11d61c225e98?signature=AYABeGQoCcWUh%2BlpsrnvN%2FZqoBgAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBwcxVM6oMk1oz0OGOKcNm%2FAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDOV%2FO2UJEDGjHyhzfgIBEIA79QnbMyVA2W3KJYvfwpntNrAKWs3DegkGub5yCQpyd2kVXS7UaRyR4jo1xgzLA%2FInxfoXbgsCUPqazf8AB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFzit8dbBVstw%2Fffy%2FNaf1XAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMIYAB%2FW85yD9c7Dv1AgEQgDsnyTO1oHv%2FLVFRq5z9zCbgyvZzqVB6OWK1PhYbSmeHNPCe%2BxKIvPlOJBk0%2Bg1QeRGQDdF61%2FA4OUfcgAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAbhy25r0MiaS8nXZC%2B5mLt8AAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwn0%2BiRM8HTgfCrUBMCARCAO0DV0trYAaxUP9jfyU8qvPHNzfyl1hCxfb9zBNqexk6ONAHsk4xPkJCII8F1%2FlIlY6W0aLkEJDt3v0ZjAgAAAAAMAAAQAAAAAAAAAAAAAAAAAOCYd%2FL%2F06Bb8yb7%2BkMYJvj%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLcVEsFwql%2FbET1giPvi39hGMG05maY1nWJFeHC4iH0J16mnyx0bqGVwjIRtUbgjuMZNVt52hTyDFNzQjd32hOEf2U%3D&product=jira&product=confluence)
- **Setup instructions:** https://github.com/mariahazmir/scrutineer/blob/main/docs/SETUP.md
- **Video:** `<YouTube link, T102>`
- **Repository:** https://github.com/mariahazmir/scrutineer

**Entry:**

- **Category:** Apps for Business Teams
- **Bonus prize:** Best Agents. Secondary sources say a submission may enter several bonuses but
  win at most one; if the form allows it, enter MCP too. The MCP section is ready either way.

---

## Tagline

Approvals prove a click. Scrutineer proves the work is ready, and catches the mistakes no single
ticket can show you.

## Inspiration

**Why "Scrutineer"?** In Formula 1, [scrutineers](https://www.formula1.com/en/latest/article/the-watchmen-the-role-of-the-fias-technical-team.4vHaDFzsU1I7czGepGsMW) check the cars against the technical rules,
before, during and after every race weekend. They don't care how fast the driver is; they check
that the car is legal to race. I wanted exactly that for legal work: an
inspection at the handoff that checks the work against the team's rules and never second-guesses
the lawyer. I call it **the Scrutineering Check**.

The F1 link is personal too. I grew up competing in F1 in Schools, and it felt right to build
Scrutineer on Atlassian, the [title partner of Williams Racing](https://www.atlassian.com/blog/inside-atlassian/atlassian-williams-partnership).

**The problem it solves.** Requests still reach lawyers incomplete:
- no signed quote, or no finance approval;
- a draft that still says `[VENDOR]`;
- a contract copied from another deal that still names the other company.

Nobody's careless. The approval button just can't tell a click from a finished job. So lawyers
spend the start of every review hunting for what's missing, send the request back, and the clock
restarts. In [BigHand's 2026 Legal Workflow Leadership Report](https://www.bighand.com/en-gb/resources/whitepapers/2026-legal-workflow-leadership-report/), 45% of firms said they spend more time checking and
verifying work.

**Before:** the lawyer finds the missing quote and the `[VENDOR]` placeholder at 11pm on
Thursday, and the deal slips. **After:** the Scrutineering Check flags both on Wednesday at 2pm,
the preparer fixes them by 2:10, and on Thursday morning the lawyer opens a clean file and reviews
the actual terms.

## What it does

**The auditable readiness gate for legal work in Jira.** The Scrutineering Check inspects every
Jira Service Management legal request against the team's own **definition of ready**. It shows
what's missing, who owes it and how to fix it, before the lawyer ever opens the file. Every flag
names its owner: Requester, Preparer, Approver or Reviewer.

**Built for** in-house legal teams that run their intake in Jira Service Management: the
paralegal who prepares the work, the lawyer who reviews it, and the legal ops lead who wants
fewer requests bounced back.

- **A readiness panel on every request.** It shows **Ready for review**, or **Needs attention**
  with each flag's reason, owner, fix hint and evidence, such as `"[VENDOR]" in Draft_v3.docx ¶14`.
- **It reads the documents.** It catches leftover placeholders, a counterparty name that
  doesn't match, a missing signature block, schedules the draft refers to but nobody attached,
  and a value in the draft that differs from the request.
- **It sees past the single ticket.** Context checks compare the request with what the site
  already knows:
  - another deal's counterparty named in this draft;
  - an earlier NDA that was declined;
  - linked work that was closed;
  - an approval recorded by the requester themselves;
  - on sites with Assets, a vendor that isn't approved.
- **Your rulebook, no code.** Admins start from a preset for an NDA, vendor contract,
  employment contract or policy review, then map their own fields. The engine works for any
  request type, legal or otherwise.
- **A pit wall for the preparer, not a scoreboard.** The preparer runs the check before
  handing work over, fixes what's flagged in private, and learns what "done" looks like from the
  tool. There are no personal error scores and no league tables.
- **People make the call.** Any flag can be overridden with a note; the name, time and note
  are kept.
- **The same check everywhere:**
  - an automatic check at handoff, with one internal comment;
  - "Still needed from you" on the customer portal;
  - an optional workflow readiness gate: no green light, no review;
  - a Rovo agent and MCP tools;
  - a Jira Automation step;
  - JQL search.
- **Insights** lead with the share of requests caught incomplete at their first check, by
  request type and never by person.

It checks **process, never law**. It never judges a clause or gives legal advice, and the agent
politely refuses legal questions, on purpose.

**Where it fits.** [Everyone's building legal's front door](https://counselcollective.org/harvey-legora-intake-legal-front-door/). Scrutineer checks the handoff behind
it. AI intake asks questions; Scrutineer checks the evidence. It reads what
actually lands in Jira, using written rules your team can show an auditor, and it happily works
alongside any intake tool. There's no new platform to roll out: it lives in the Jira your
business already uses.

## How I built it (Forge)

Scrutineer is a [Forge](https://developer.atlassian.com/platform/forge/) app, written in TypeScript, running entirely on Atlassian's platform. The full module list is in [manifest.yml](https://github.com/mariahazmir/scrutineer/blob/main/manifest.yml).

- **Modules:**
  - `jira:issuePanel`, `jira:issueContext`, `jira:adminPage`;
  - `jiraServiceManagement:portalRequestDetailPanel` (Still needed from you);
  - `jira:workflowValidator` (the readiness gate, a Jira expression that reads only the stored
    result);
  - `jira:entityProperty` (JQL search);
  - an issue-updated `trigger`;
  - `rovo:agent` with two `action`s;
  - `rovo:mcp`;
  - `automation:actionProvider`.
- **One engine.** Every surface calls the same `runCheck` entry point. The engine is pure
  functions over a snapshot of the request: same inputs, same result, and no AI model decides
  an outcome.
- **Storage:** Forge storage keeps settings, versioned definitions, results and history.
- **UI:** Custom UI with Atlassian Design System components.
- **Word drafts:** read inside the function. Only outcomes and short evidence snippets are
  stored, never documents.
- **Permissions:**
  - Panel and MCP runs act as the user.
  - Runs as the app never name another request.
  - Stored results hide requests the viewer can't see.
- **Privacy mode** keeps Scrutineer out of attachments altogether. What's read, stored and shared is in [PRIVACY.md](https://github.com/mariahazmir/scrutineer/blob/main/PRIVACY.md).
- **Tests:** 582 unit tests cover every check type and the three demo requests.

## Best Agents: the Scrutineer Rovo agent

Ask "Is LEGAL-14 ready for review?" or "What does ready mean for an NDA?". The agent runs the
same check the panel runs and reports its result: the flags, who owes each one and the fixes.

- It never makes up a flag and never answers from memory. Its rules are in the [agent prompt](https://github.com/mariahazmir/scrutineer/blob/main/src/rovo/prompt/prompt.md), and [docs/agent-eval.md](https://github.com/mariahazmir/scrutineer/blob/main/docs/agent-eval.md) records how it was tested.
- It refuses legal opinions, risk assessments and drafting with a fixed reply: a lawyer should
  answer that.
- When Rovo passes no user sign-in, it runs as the app only after Jira confirms the user can see
  the request.

Its answers come from the same rulebook as the panel, so the agent and the lawyer's screen always
agree.

## MCP tools

The same two actions are offered as MCP tools through `rovo:mcp`. Once a site admin turns them
on, an AI client such as Claude or VS Code can connect with OAuth, act as that user and ask
whether a request is ready. It gets the same summary the panel shows: outcomes, reasons and
short evidence, never documents. The repository includes a [skill file](https://github.com/mariahazmir/scrutineer/blob/main/docs/skill.md) that
tells a client how to use the tools and how to repeat results.

## Challenges I ran into

- **Reading other requests safely.** Context checks read other requests in the project, but a
  result must never show someone a request they can't see. Runs as the app say "another request
  in this project" instead, and stored results are filtered for each viewer.
- **Missing products.** A site may not have Assets, or Scrutineer may not be installed on
  Confluence. The checks then say why, instead of failing quietly.
- **Never blocking by accident.** The only way to block a request is the gate an admin adds to a
  workflow.

## Accomplishments I'm proud of

I built Scrutineer solo, from the first commit on 7 December. Here's what I'm proudest of. The measurements and test runs behind each one are in the [development log](https://github.com/mariahazmir/scrutineer/blob/main/docs/DEV.md).

- **Fast enough to forget about.** A full check on a request with five Word attachments
  takes under 3 seconds on the server. That's about 8 MB downloaded and read. The rules engine
  itself takes 30 to 80 milliseconds of that.
- **Same inputs, same result, proven.** I ran the same request 10 times in a row, and all
  10 results were identical, apart from the time each one ran.
- **One engine, ten Forge modules.** Each of these is a different way into the same engine,
  so they can never disagree:
  - the issue panel and the right-hand lozenge;
  - the admin page;
  - the customer portal;
  - the trigger at handoff;
  - the workflow gate;
  - JQL search;
  - the Rovo agent;
  - MCP;
  - the Automation step.
- **Twenty kinds of check**, from the paperwork on the request, to the Word draft itself, to
  what the rest of the site already knows about the deal.
- **582 unit tests.** Every check type is covered, along with the three demo requests as
  golden fixtures.
- **All 15 end-to-end validation scenarios pass on a live site.** They cover the panel,
  overrides, versioned rules, the automatic check, the gate, JQL, the agent, privacy mode and
  requests with no rules.
- **An agent that knows its limits.** I asked it "Is the indemnity clause acceptable?" and it
  answered with its fixed line: a lawyer should answer that. Then it offered to run the
  readiness check instead.
- **MCP tested with a real client.** MCP Inspector connected through Atlassian's OAuth and got
  the same result as the panel. For a request the user can't see, it got a neutral "not found"
  message instead.
- **Keyboard-first.** An accessibility pass fixed eight focus and screen-reader issues. Every
  status shows an icon and a text label as well as colour.
- **Privacy that holds up.** A result never shows anyone a request they can't see, even when
  the check read it. Privacy mode keeps Scrutineer out of attachments altogether.
- **A [setup guide](https://github.com/mariahazmir/scrutineer/blob/main/docs/SETUP.md) that works first time.** I rehearsed the full setup on a brand-new legal
  project, and all three demo requests gave exactly the expected result.

## What I learned

A narrow, deterministic scope builds trust. Lawyers will gladly take a tool that checks the
paperwork and leaves the law to them.

## What's next

- A user-validation round with in-house legal teams.
- Automatic clean-up of old results.
- More presets, so more teams get their own rulebook from day one.

Let lawyers review law, not paperwork.

## Built with

Atlassian Forge, Jira Service Management, Rovo, MCP, Confluence, JSM Assets, TypeScript, React,
Atlassian Design System, Vitest.
