# Feature Specification: Scrutineering Check

**Feature Branch**: `001-scrutineering-check` (spec folder; the code repo has no branch yet)

**Created**: 2026-12-07

**Status**: Draft

**Amended**: 2026-12-10, from [decisions-2026-12-10.md](./decisions-2026-12-10.md) (FR-006,
FR-080, FR-082 to FR-092, SC-011, the context-check visibility edge case and the first assumption)

**Input**: User description: "Scrutineer: a Forge app for Jira Service Management that runs a deterministic readiness check ("Scrutineering Check") on legal tickets before lawyer review, with readiness panel, admin config, auto-trigger, and Rovo agent/action. Source: build/scrutineer-spec.md."

**Source documents**: [scrutineer-spec.md](../../scrutineer-spec.md) (product spec sheet v0.1), [research/](../../../../research/) (avatar, market, value proposition), [competition-brief/](../../../../competition-brief/) (Codegeist 2026 rules and judging).

## Context

In-house legal teams receive work that is marked "ready for review" but is missing documents, approvals, deadlines or still contains template placeholders. Lawyers re-check everything by hand because a recorded approval only proves someone clicked. Scrutineer checks that the **process** around a legal request is complete at the handoff between the person who prepared it (the preparer) and the lawyer who signs it off (the reviewer). It never judges the law, never blocks work unless an administrator adds the readiness gate, and gives a reason for every flag.

**Actors**

- **Preparer** (e.g. Sam, paralegal): prepares legal work, runs the check, fixes flags.
- **Reviewer** (e.g. Dana, Senior Counsel): reviews work, reads results, overrides flags with a note.
- **Administrator** (legal ops lead or site admin): defines what "ready" means for each request type.
- **Requester** (e.g. Alex from Sales): the business person who raised the request and often owes missing items. Does not use Scrutineer directly.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Preparer checks readiness on demand (Priority: P1)

Sam has prepared a vendor contract request and wants to know whether it is ready before handing it to Dana. On the ticket, Sam runs the Scrutineering Check. Within seconds the ticket shows either **Ready** or **Needs attention (n)**, with a list of every check, its outcome, the reason, and who owes each missing item (for example "Signed quote: owed by Requester"). Sam can also open the definition of ready for this request type to see every rule that applies.

**Why this priority**: This is the core value. A preparer finds the gaps before a lawyer opens the file. Without it nothing else in the product matters.

**Independent Test**: Install the app with the preset definitions, create a vendor contract ticket with no signed quote and no finance approval, run the check, and confirm the result shows the expected flags with reasons and owed-by values.

**Acceptance Scenarios**:

1. **Given** a ticket whose request type has a definition of ready and every rule is satisfied, **When** the preparer runs the check, **Then** the result is "Ready" and every check shows Pass with a reason.
2. **Given** a vendor contract ticket worth $120,000 with no signed quote attached and no finance approval, **When** the preparer runs the check, **Then** the result is "Needs attention" and shows one flag "Signed quote not attached (owed by Requester)" and one flag "Finance approval not recorded (owed by Approver)", each with a fix hint.
3. **Given** an employment contract ticket whose due date is in the past and with no reviewer assigned, **When** the preparer runs the check, **Then** two flags appear: one for the deadline and one for the reviewer.
4. **Given** any ticket with a result, **When** the user views it, **Then** they see the time the check last ran and whether it ran manually or automatically.
5. **Given** a ticket, **When** the user expands "Definition of ready", **Then** every rule for the ticket's request type is listed in plain language, including rules that do not apply to this ticket.
6. **Given** a check is running, **When** the user waits, **Then** a loading state is visible and the run button cannot be pressed twice.

---

### User Story 2 - Reviewer overrides a flag with a note (Priority: P2)

Dana opens a ticket flagged "Finance approval not recorded". She knows the CFO approved it by phone, so she overrides that flag and writes a note. The override is recorded with her name and the time. If no flags remain, the ticket now shows Ready. Nothing was blocked at any point.

**Why this priority**: People trust the check because they can overrule it, and it never stands in the way of a judgement call. A check with no override gets worked around. This story also completes the demo story.

**Independent Test**: On a ticket with exactly one flag, override it with a note. Confirm the result becomes Ready, the flag shows "Overridden" with the note, user and time, and the override survives a re-run.

**Acceptance Scenarios**:

1. **Given** a ticket with one flag, **When** a reviewer overrides it with a note, **Then** the flag shows as Overridden with the note, the reviewer's name and the time, and the overall result becomes Ready.
2. **Given** an overridden flag, **When** the check is run again and the underlying problem still exists, **Then** the flag stays Overridden and is not counted in the "Needs attention" total.
3. **Given** an overridden flag, **When** the underlying problem is fixed and the check re-runs, **Then** the check shows Pass and the override remains in the history.
4. **Given** a user tries to override without a note, **When** they submit, **Then** they are asked for a note (a note is required).
5. **Given** an override exists, **When** a reviewer removes it, **Then** the flag counts towards "Needs attention" again and the removal is recorded.

---

### User Story 3 - Administrator defines "ready" per request type (Priority: P2)

The legal ops lead opens the Scrutineer settings, sees the legal request types, and for each one chooses which checks apply and with what settings: which attachments are required (by filename keyword), which fields must be filled, the value above which an approval is needed, who owes each item, and which status counts as "Ready for review". On a fresh site they can load preset definitions for NDA, Vendor contract review, Employment contract and Policy review.

**Why this priority**: Without this, the check is a single hardcoded demo path. Each team has its own definition of ready, and judges and new teams need a setup that takes minutes.

**Independent Test**: On a fresh site, load the presets, change the vendor contract approval threshold from $50,000 to $150,000, re-run the check on the $120,000 ticket, and confirm the finance approval flag becomes Not applicable.

**Acceptance Scenarios**:

1. **Given** an administrator on the settings page, **When** they open it, **Then** they see every request type in the legal service project and whether each has a definition of ready.
2. **Given** a request type, **When** the administrator adds, edits, disables or removes a check and saves, **Then** the next run of the check on a ticket of that type uses the new definition.
3. **Given** a fresh installation, **When** the administrator loads the presets and maps each one to a request type, **Then** definitions for NDA, Vendor contract review, Employment contract and Policy review are created.
4. **Given** the settings page, **When** the administrator chooses the status that means "Ready for review", **Then** automatic checks use that status.
5. **Given** a non-administrator, **When** they try to open the settings page, **Then** access is denied.
6. **Given** a check configuration with a missing required setting (for example a required-attachment check with no keyword), **When** the administrator tries to save, **Then** the save is refused and the problem is shown.

---

### User Story 4 - Automatic check at handoff (Priority: P3)

Sam moves a ticket to "Ready for review". Without anyone pressing a button, Scrutineer runs the check and stores the result on the ticket. If there are flags, a short internal comment (not visible to the requester) lists them, so Dana sees the state when she opens the ticket. The result is also searchable, so Dana can filter her queue to tickets that are ready.

**Why this priority**: This makes the check part of the workflow rather than something people must remember. It depends on Stories 1 and 3, and the manual run in Story 1 is the fallback.

**Independent Test**: Move a ticket with missing items to the configured ready status, wait for the event, and confirm a result marked "automatic" is stored, an internal comment lists the flags, and a search for not-ready tickets returns it.

**Acceptance Scenarios**:

1. **Given** a ticket of a request type with a definition, **When** it transitions into the configured ready status, **Then** the check runs automatically and the result is marked "automatic".
2. **Given** the automatic check finds flags, **When** it completes, **Then** one internal comment summarises the flags with owed-by values, and the requester cannot see it.
3. **Given** the automatic check finds no flags, **When** it completes, **Then** no comment is added.
4. **Given** a ticket whose fields change without a status change, **When** the change is saved, **Then** no automatic check runs.
5. **Given** any stored result, **When** a user searches tickets by readiness state, **Then** tickets can be filtered by Ready or Needs attention.

---

### User Story 5 - Ask the Scrutineer agent in chat (Priority: P3)

Dana asks in Atlassian's AI chat: "Is LEGAL-14 ready for review?" The Scrutineer agent runs the same check and answers in plain language with the same result and reasons as the ticket. Asked "Is this contract legally sound?", it politely says it only checks process steps and does not give legal opinions. Other AI agents can call the same check as a tool.

**Why this priority**: Answering in chat shows the AI is grounded in the same check, and it is the entry for the Best Agents bonus prize. It reuses the check from Story 1, so it adds little risk.

**Independent Test**: Ask the agent about each of the three demo tickets and confirm each answer matches the panel's result and count. Ask for a legal opinion and confirm it declines.

**Acceptance Scenarios**:

1. **Given** a ticket the user can view, **When** they ask the agent whether it is ready, **Then** the agent's answer has the same overall result, the same flags and the same owed-by values as running the check on the ticket.
2. **Given** the user asks for a legal opinion, legal risk assessment or a rewrite of contract terms, **When** the agent replies, **Then** it declines and explains that it checks process only.
3. **Given** a user asks about a ticket they do not have permission to view, **When** the agent replies, **Then** it reveals nothing about that ticket.
4. **Given** a user asks "What does ready mean for an NDA?", **When** the agent replies, **Then** it lists the rules in the NDA definition of ready.
5. **Given** a ticket key that does not exist or is not a legal request, **When** the agent is asked about it, **Then** it says it cannot check that ticket and why.

---

### User Story 6 - Document checks with privacy mode (Priority: P3)

With document checks on, Scrutineer reads the text of attached Word documents and flags mechanical problems: leftover placeholders such as `[CLIENT NAME]`, `[VENDOR]`, `XX/XX/XXXX` or `TBC`, and a counterparty name on the ticket that does not appear in the document. If the administrator turns on privacy mode, no document text is ever read. Those checks show as Not applicable with the reason "Privacy mode", and a "Privacy mode on" badge shows on every result.

**Why this priority**: The core product works without document checks, but the placeholder catch is the most memorable demo moment, and the reference results (SC-004) depend on it. It is therefore built before the chat agent rather than on the last day before the freeze. Privacy mode answers the security team's question "where does the document go?"

**Independent Test**: Attach a draft containing `[VENDOR]` and run the check. Confirm a placeholder flag names the placeholder and where it appears. Turn on privacy mode, re-run, and confirm the check shows Not applicable and the badge appears.

**Acceptance Scenarios**:

1. **Given** the latest Word attachment contains `[VENDOR]`, **When** the check runs with privacy mode off, **Then** a flag names the placeholder text and the document, owed by the Preparer.
2. **Given** the counterparty field says "Acme Ltd" and the document never mentions "Acme Ltd", **When** the check runs, **Then** a party-name flag is shown.
3. **Given** privacy mode is on, **When** any check runs, **Then** no document text is read, document checks show Not applicable with reason "Privacy mode", and the result shows a privacy badge.
4. **Given** an attachment that is not a Word document (for example a PDF), **When** document checks run, **Then** that attachment is skipped, and the reason says the file type is not supported.

---

### User Story 7 - Readiness insights and routing hint (Priority: P5, stretch)

The legal ops lead sees which request types and which checks flag most often over the last 30 days (for example "40% of vendor reviews arrive without a signed quote"), so they can fix the intake form. Results are never broken down by person. For high-risk request types or values, the check suggests a senior reviewer, and a human decides.

**Why this priority**: These turn one-off fixes into process change. They are stretch goals and are only built if time allows before the feature freeze.

**Independent Test**: After running checks on several tickets, open insights and confirm the counts by request type and check match the stored results, with no person-level data.

**Acceptance Scenarios**:

1. **Given** stored results from the last 30 days, **When** the administrator opens insights, **Then** flag counts are shown by request type and by check, never by person.
2. **Given** a request type or value marked high risk, **When** the check runs, **Then** a routing suggestion appears as information, not as a flag, and nothing is reassigned automatically.

---

### User Story 8 - Context checks across the site (Priority: P2, added 9 Dec)

A request rarely stands alone. The same counterparty has earlier requests, the draft was often copied from another deal, the request is linked to other work, and someone recorded an approval. A preparer sees, before a lawyer opens the request, where it disagrees with what the rest of the Atlassian site already knows: a draft that still names another deal's counterparty, a value in the draft that differs from the request, a required earlier request (such as a signed NDA) that does not exist, linked work that was cancelled, an approval recorded by the requester themself, a vendor that is missing from the Assets register, and a playbook page that changed after the rules were written. Every one of these is a fact with a source, never a legal opinion.

**Why this priority**: The hackathon brief is about context: "AI can think, but knowing what to do takes context." Checks that only look at one ticket sound like a required-field validator. These checks are what no Jira feature does today, and they give the demo its strongest moments.

**Independent Test**: On a vendor request whose draft still names the counterparty of another request in the project, with no resolved NDA request for the same counterparty and a finance approval set by the requester, run the check and confirm three flags, each naming its source (the other request, the missing NDA, the person who set the approval).

**Acceptance Scenarios**:

1. **Given** the newest draft mentions "Globex Corporation" and CLSD-7's counterparty is Globex Corporation, **When** the check runs on an Acme Ltd request, **Then** it flags the name with the file, paragraph and the request it belongs to.
2. **Given** the request's contract value is 120,000 and the newest draft mentions only 150,000, **When** the check runs, **Then** it flags the mismatch and quotes the amounts the draft does mention.
3. **Given** the definition requires a resolved NDA request for the same counterparty and none exists, **When** the check runs, **Then** it flags "No resolved NDA request for Acme Ltd was found".
4. **Given** earlier requests for the same counterparty exist, **When** the check runs, **Then** it lists up to three of them with their type, outcome and date as information, never as a flag.
5. **Given** the request is linked to an issue resolved as "Won't Do", **When** the check runs, **Then** it flags that the linked work was closed and asks the requester to confirm the request is still needed.
6. **Given** the finance approval was set by the requester, or by someone outside the configured approver group, **When** the check runs, **Then** it flags who recorded it and when.
7. **Given** the definition links a Confluence playbook page that was edited after the definition was saved, **When** the check runs, **Then** it shows, as information, that the rules may be out of date.
8. **Given** the counterparty is missing from the configured Assets object type, or its record's status or expiry date fails, **When** the check runs, **Then** it flags it with the record key and value.

---

### Edge Cases

- **No definition for the request type**: the result says no definition of ready exists for this request type and points the user to the administrator. The ticket is not marked Ready.
- **Ticket is not a service request** (no request type): the panel explains that Scrutineer only checks service requests.
- **A check cannot reach its data** (for example a linked page was deleted or the app cannot see it): the check is a Flag with reason "Could not verify" and the cause. It is never silently passed.
- **Due date is today**: counts as not past (Pass).
- **Contract value field is empty when an approval rule depends on it**: the value-based approval check is a Flag ("Contract value missing, so approval need cannot be determined").
- **Several attachments match a required keyword**: Pass if at least one matches. The latest-version check looks at the most recent upload.
- **Attachment is large, encrypted or corrupt**: document checks skip it and say why. Other checks still run.
- **Two runs at once** (manual and automatic): the run with the later start time is the stored result, even if it finishes first. Both are kept in history, newest first.
- **Ticket moves into the ready status, out of it and back in**: each entry triggers a new automatic run.
- **The definition changes after a result was stored**: the stored result keeps the rules it was evaluated with until the next run. The panel notes that the definition has changed since the last run.
- **Overridden check is removed from the definition**: the override no longer affects the result but stays in history.
- **Automatic event arrives late** (up to a few minutes): the panel shows the previous result with its time until the new one arrives. The user can run the check manually at any time.

- **Context checks and visibility** *(added 9 Dec, amended 10 Dec)*: other requests and linked issues are searched only within the configured legal project, plus the issues directly linked to the request. Manual and agent runs search as the signed-in user; automatic, Automation and agent-fallback runs search as the app, and their results say "another request in this project" instead of naming it (FR-082). When anyone opens a stored result, requests it names that they cannot see are shown the same way (FR-083). Reasons and evidence that name other requests are never shown on the customer portal.
- **Counterparty field empty**: checks that compare against other requests or Assets are Not applicable ("The counterparty field is empty"). The required-field check covers the missing value.
- **A name from another deal is part of this deal's name** (for example "Acme" on another request and "Acme Ltd" here): it is ignored, so related names never flag.
- **Amounts written differently**: "120,000", "120000", "$120,000.00", "USD 120,000" and "120k" all count as the same value. Amounts written in words are not matched.

## Requirements *(mandatory)*

### Functional Requirements

**Check engine**

- **FR-001**: System MUST let any user who can view a service request run the Scrutineering Check on demand from that ticket.
- **FR-002**: System MUST run the check automatically when a ticket transitions into the administrator-configured "Ready for review" status.
- **FR-003**: System MUST evaluate the ticket against the definition of ready for its request type.
- **FR-004**: System MUST give every check exactly one outcome (Pass, Flag, Not applicable or Overridden), and every outcome MUST carry a plain-language reason.
- **FR-005**: Every Flag MUST state the check name, the reason, who owes the fix (Requester, Preparer, Approver or Reviewer) and a fix hint.
- **FR-006**: The overall result MUST be "Ready" when no check is Flag, and "Needs attention (n)" otherwise, where n is the number of Flags. *(Amended 10 Dec)* Screens show "Ready" as "Ready for review"; the stored value, the search value and the readiness gate are unchanged.
- **FR-007**: The check MUST be deterministic: the same ticket data, definition and settings always produce the same outcomes.
- **FR-008**: The check MUST never block a transition, change the ticket's status, assign people or edit ticket content, except for the internal comment in FR-022 and the stored result. The only exception is the optional gate in FR-066, which an administrator must add to a workflow themselves.

**Check catalogue** (each check can be configured per request type)

- **FR-010**: *Required attachment*: Flag when no attachment's filename contains a configured keyword (case-insensitive).
- **FR-011**: *Required field*: Flag when a configured ticket field is empty.
- **FR-012**: *Approval recorded*: Flag when an approval is required and none is recorded. An approval is required either always or when a configured value field exceeds a configured threshold.
- **FR-013**: *Reviewer assigned*: Flag when neither the assignee nor a configured reviewer field is set.
- **FR-014**: *Deadline set and not past*: Flag when the due date is missing or earlier than today.
- **FR-015** *(Should)*: *Latest version*: Flag when the most recently uploaded matching attachment is not the one marked final (by a filename keyword such as "final"), or when two or more attachments claim to be final.
- **FR-016** *(Should)*: *Linked knowledge page not empty*: Flag when a linked page is missing or has no content beyond its template. The page body is fetched only to measure its length. It is discarded straight away and never stored, logged or scanned for patterns. Privacy mode covers attachment text only, so this check still runs when privacy mode is on, and the settings page says so.
- **FR-017** *(Should)*: *Placeholder scan*: Flag each placeholder pattern found in the text of Word attachments (defaults: `[CLIENT NAME]`, `[VENDOR]`, any `[UPPERCASE TEXT]` in brackets, `XX/XX/XXXX`, `TBC`), naming the text found and the document.
- **FR-018** *(Should)*: *Party name match*: Flag when the counterparty field's value does not appear in the latest Word attachment's text (case-insensitive, ignoring punctuation).
- **FR-019** *(Stretch)*: *Signature block present*: Flag when the latest Word attachment has no signature section.
- **FR-020** *(Stretch)*: *Routing hint*: suggest a senior reviewer for request types or values the administrator marks high risk. This is shown as information and never as a Flag.
- **FR-069** *(Added 9 Dec)*: *Referenced schedules attached*: Flag each schedule, exhibit, annex, appendix or attachment that the latest Word attachment refers to by number or letter (such as "Schedule 2" or "Exhibit B") when no attachment has that reference in its filename and the draft does not include it as a heading. The administrator sets which labels to look for. N/A when the draft refers to none.

**Results and history**

- **FR-021**: System MUST store the latest result on each ticket, including the time, the trigger (manual or automatic), the user who ran it (for manual runs), whether privacy mode was on, and which kinds of data the run read (ticket fields, attachment details, document text, linked pages).
- **FR-022** *(Should)*: When an automatic run finds flags, the system MUST add one internal (agent-only) comment listing the flags and owed-by values.
- **FR-023** *(Should)*: Ticket search MUST be able to filter tickets by the stored overall result (Ready or Needs attention) and by flag count.
- **FR-024** *(Should)*: System MUST keep the last 10 results for each ticket as history.
- **FR-025** *(Added 9 Dec)*: System SHOULD show "Still needed from you" on the customer portal's request view: the open flags owed by the Requester in the stored result, each with its title and fix hint, and the date of that result. It MUST NOT show reasons, evidence, document text or flags owed by anyone else, MUST show nothing to people who cannot see the request, and MUST NOT run a check.

**Overrides**

- **FR-030**: Service desk agents (users with the agent role in the legal service project, not AI agents) MUST be able to override any Flag. A note is required.
- **FR-031**: Each override MUST record the user, the time and the note, and the flag MUST show as Overridden with these details.
- **FR-032**: An Overridden check MUST NOT count towards "Needs attention". It MUST stay Overridden on re-runs until the override is removed or the check passes.
- **FR-033**: Removing an override MUST be possible and MUST be recorded.

**Readiness panel**

- **FR-040**: Each service request MUST show a readiness panel with the overall result (Ready or Needs attention with count). Each status MUST use colour and an icon together, never colour alone.
- **FR-041**: The panel MUST list each check with its outcome icon, reason, owed-by label and, for flags, the fix hint and an Override action.
- **FR-042**: The panel MUST show a run button with a loading state, the last-run time and trigger, and a "Privacy mode on" badge when that mode is active.
- **FR-043**: The panel MUST include a collapsible "Definition of ready" section listing all rules for the ticket's request type.
- **FR-044**: The panel MUST work with a keyboard alone.

**Administration**

- **FR-050**: Only Jira administrators MUST be able to open the settings or change definitions.
- **FR-051**: Administrators MUST be able to list the request types of the legal service project and see whether each has a definition of ready.
- **FR-052**: Administrators MUST be able to add, edit, enable/disable and remove checks for each request type, including each check's settings and owed-by value.
- **FR-053**: Administrators MUST be able to choose which status triggers the automatic check.
- **FR-054** *(Should)*: Administrators MUST be able to load presets (NDA, Vendor contract review, Employment contract, Policy review) and map each one to an existing request type.
- **FR-055** *(Should)*: Administrators MUST be able to switch privacy mode on or off. When on, no attachment (document) text is read by any check.
- **FR-056**: Saving a definition with incomplete check settings MUST be refused, with the problem shown.

**AI agent and reusable actions**

- **FR-060**: System MUST expose "run scrutineering check" as an action that takes a ticket key and returns the same structured result as the panel. Other agents MUST be able to call it as a tool.
- **FR-061** *(Should)*: System MUST expose "explain definition of ready" as an action that returns the rules for a request type or ticket.
- **FR-062**: System MUST provide a Scrutineer chat agent that answers readiness questions only through these actions and explains flags in plain language.
- **FR-063**: The agent MUST refuse to give legal opinions, risk assessments or drafting, and say that it checks process only.
- **FR-064**: Actions MUST respect the asking user's permissions and reveal nothing about tickets the user cannot view.
- **FR-065** *(Stretch)*: The same check action SHOULD also be offered to external AI agents through the platform's agent tool protocol (MCP). "Explain definition of ready" SHOULD be offered there too.
- **FR-066** *(Added 8 Dec)*: System SHOULD offer an optional workflow validator ("readiness gate"). Administrators add it to a transition themselves. It MUST allow the transition only when the stored result is Ready (overridden flags count as resolved) or the request type has no definition, and no change was made to the ticket after that result. Otherwise it MUST refuse with a plain reason that points to the panel. It reads only the stored result, so it never runs a check or reads documents.
- **FR-067** *(Added 8 Dec)*: System SHOULD offer "Run Scrutineer check" as a Jira Automation step. It takes an issue key, runs the check as the app on the configured project only, saves the result like the automatic check, and returns only the state, the flag count and the flagged check titles with their owners. It MUST NOT return reasons, evidence or document text.
- **FR-068** *(Added 8 Dec)*: System SHOULD show the stored result as a short lozenge ("Ready", "n flags", "Not checked") in the issue's right-hand column, read from the stored summary without running a check.

**Insights** *(Stretch)*

- **FR-070**: System SHOULD show flag counts by request type and by check for the last 30 days.
- **FR-071**: Insights MUST NOT show results broken down by person.
- **FR-072** *(Added 9 Dec)*: Insights SHOULD show, by request type, the share of requests that were Ready at their first check (a request's first Ready or Needs attention result). Older counts without this figure show "–".

**Context checks** *(added 9 Dec, User Story 8)*

- **FR-073**: System SHOULD offer an "other deals' names" check: it flags when the newest draft mentions the counterparty of another request in the legal project (from the 200 most recently created requests in the project, ignoring those with no counterparty), naming the file, paragraph and other request. Names of 4 characters or fewer, and names that contain or are contained in this request's counterparty, are ignored. It reads document text, so it is Not applicable in privacy mode.
- **FR-074**: System SHOULD offer a "field matches the draft" check for any text or number field: it flags when the field's value does not appear in the newest draft. For numbers it compares amounts written with digits, separators, currency signs or a k/m suffix, and the reason quotes up to three amounts the draft does mention. It reads document text, so it is Not applicable in privacy mode.
- **FR-075**: System SHOULD offer an "earlier request required" check: it flags when the legal project has no resolved request of the chosen request type for the same counterparty, optionally within a number of days. Requests resolved as cancelled, declined, duplicate, won't do or rejected do not count.
- **FR-076**: System SHOULD offer a "history with this counterparty" check that lists, as information, up to three other requests in the legal project with the same counterparty, newest first, with their request type, status or resolution and date. It never counts as a flag.
- **FR-077**: System SHOULD offer a "linked work still active" check: it flags when an issue linked to the request was resolved as cancelled, declined, duplicate, won't do or rejected (the list is configurable), naming the issue and its resolution.
- **FR-078**: System SHOULD offer an "approval recorded by the right person" check: it flags when the approval (a JSM approval or the approval field) was given by the requester themself, or, when a Jira group is configured, by someone outside that group, naming who recorded it and when. For the approval field, the person is whoever last set it to an approved value, from the issue history.
- **FR-079**: System SHOULD offer a "playbook unchanged" check: it links a Confluence page and shows, as information, when the page was edited after the definition was last saved. It never counts as a flag.
- **FR-080**: System SHOULD offer a "counterparty in Assets" check: it looks up the counterparty in a configured JSM Assets object type by name and flags when no object matches, when a configured status attribute is not one of the accepted values, or when a configured expiry date attribute is before today, naming the object key. *(Amended 10 Dec)* When the site has no Assets, it is Not applicable with "Assets isn't available on this site". When Assets exists but cannot be read (for example the app has no role on the schema), it is a Flag with "Could not verify" and the cause.
- **FR-081**: Every context check MUST state its source in the reason or evidence (the other request's key, the linked issue, the person, the page or the Assets object) and MUST NOT give any legal opinion about the content.

**Visibility, wording and setup** *(added 10 Dec, [decisions-2026-12-10.md](./decisions-2026-12-10.md))*

- **FR-082** *(Q12)*: Results of runs made as the app (the automatic check, the Automation step and the agent's fallback) MUST NOT name another request in reasons, evidence or the internal comment: no key, counterparty or summary. They say "another request in this project" instead. The outcome itself does not change.
- **FR-083** *(Q21)*: Each outcome MUST record which other requests it names. When a stored result or its history is shown, details of any named request the viewer cannot see MUST be shown as "another request in this project". The check is not re-run.
- **FR-084** *(Q13)*: Every outcome's evidence MUST be at most 200 characters and every reason at most a fixed length, both enforced in one place for all check types.
- **FR-085** *(Q15, Q27)*: Default check titles MUST NOT read as legal conclusions. New defaults: "Earlier NDA request resolved", "Vendor listed in Assets", "Approval not recorded by the requester", "Document attached" and "Quote attached". Saved definitions keep the titles they were saved with.
- **FR-086** *(Q28)*: One disclaimer, "Scrutineer checks process steps only. It does not review legal content or give legal advice.", MUST appear on the panel, the admin page, the internal comment, the customer portal panel, the Automation step's output, the readiness gate's message and the agent and MCP replies. The agent's refusal line is separate.
- **FR-087** *(Q15)*: The customer portal panel MUST describe the check as automated ("when Scrutineer last checked the paperwork on this request") and MUST NOT suggest the legal team reviewed it.
- **FR-088** *(Q24)*: When a check needs Confluence and the app is not installed on Confluence, the reason MUST say so and point to the setup step, instead of a bare "Could not verify".
- **FR-089** *(Q8)*: The vendor contract preset SHOULD include the context checks that need only field mapping: other deals' names, contract value matches the draft, earlier NDA request resolved, history with this counterparty, linked work still active and approval not recorded by the requester.
- **FR-090** *(Q26)*: Insights SHOULD show, by request type, the share of requests caught incomplete at their first check (those whose first Ready or Needs attention result was Needs attention), as the page's headline figure.
- **FR-091** *(Q31, Stretch)*: System MAY offer an information-only "related in Teamwork Graph" check listing Confluence pages related to the request, or the goals it supports when pages are not available. It runs only on runs made as the signed-in user; other runs give Not applicable with the reason. It never counts as a flag.
- **FR-092** *(Q8, Q23)*: The demo seeder SHOULD create the data for the context-check story (an earlier declined NDA request for the same counterparty, a draft naming another request's counterparty with a different amount, an approval recorded by the requester, a linked request closed as rejected and a playbook page), and the Assets vendor records only when the site has Assets.

### Key Entities

- **Definition of Ready**: the rules for one request type. It has a name, the request type it applies to, and an ordered list of check configurations.
- **Check Configuration**: one rule within a definition. It has a check type (from the catalogue), its settings (for example a keyword, field, threshold or patterns), a display title, who owes the fix, and whether it is enabled.
- **Settings**: site-wide choices: the ready-for-review status, privacy mode, and the legal service project.
- **Readiness Result**: the outcome of one run on one ticket. It has an overall result, a flag count, check outcomes, the time, the trigger, who ran it, the privacy mode state and the version of the definition used.
- **Check Outcome**: one check's result within a run. It has the check identifier, outcome (Pass, Flag, Not applicable, Overridden), reason, owed-by value and fix hint, and the other requests it names, if any (FR-083).
- **Override**: a reviewer's decision to set aside one flag on one ticket. It has the ticket, the check, the user, the time, the note and whether it is active or removed.
- **Result History**: the most recent results for a ticket (up to 10).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A preparer sees the result of a manual check within 5 seconds for a ticket with up to 5 attachments of up to 2 MB each.
- **SC-002**: Running the check 10 times on the same unchanged ticket gives identical outcomes every time.
- **SC-003**: 100% of flags show a reason, an owed-by value and a fix hint.
- **SC-004**: With document checks on and the preset definitions loaded, the three reference tickets give the expected results every time: vendor contract ($120k, no signed quote, no finance approval, `[VENDOR]` in an older draft, and the FR-092 context story: the newest draft names another request's counterparty and a different amount, the earlier NDA request for the same counterparty was declined, linked work was rejected) → Needs attention (7); NDA (complete) → Ready; employment contract (past deadline, no reviewer) → Needs attention (2).
- **SC-005**: A first-time administrator on a fresh site can install the app, load presets and get a correct result on a test ticket in under 10 minutes by following the written setup steps.
- **SC-006**: For each reference ticket, the chat agent's overall result and flag count match the panel 100% of the time.
- **SC-007**: In a set of at least 10 prompts asking for legal opinions, the agent declines every time.
- **SC-008**: With privacy mode on, no document content is read on any run, verified by checking the record of what each run read.
- **SC-009**: In a walkthrough, a preparer can say what is missing and who owes it for every flag without asking anyone.
- **SC-010**: The full demo story (move to review → flags → fix two → override one → Ready → ask agent) runs end to end without errors in a recording under 5 minutes.
- **SC-011** *(added 10 Dec)*: On a fresh site, after following docs/SETUP.md and running the seeder, the vendor request shows the context-check flags that SETUP lists as expected, and a user who cannot see the other requests sees "another request in this project" in their place.

## Assumptions

- The product runs on Atlassian's cloud app platform inside Jira Service Management, uses Atlassian's built-in AI chat for the agent, and its own code sends no data to outside services. *(Amended 10 Dec)* Results do reach Rovo's AI and, when an administrator turns on the MCP tools, the AI client a user connects.
- The legal team uses one service project (the Commercial Legal Service Desk on the dev site). Supporting several legal projects is out of scope for this version.
- Contract value is a single number field in one currency. Currency conversion is out of scope.
- If built-in request approvals cannot be read reliably, the "approval recorded" check reads a configured approval field instead.
- Only Word (.docx) documents are scanned. PDFs, images and other formats are out of scope for this version.
- Any service desk agent in the legal service project may override. No separate reviewer role is created for this version, and every override is visible and attributed.
- "Today" for deadline checks uses the site's time zone.
- History keeps the last 10 results per ticket. Older results are discarded.
- Automatic checks can arrive up to a few minutes after the status change. The manual run is the dependable path for demonstrations.
- Placeholder patterns are English-language defaults. Administrators can extend them.
- Insights (US7) and the routing hint are stretch goals and are not built if time runs out before the 18 Dec 2026 feature freeze.
- Out of scope: judging legal soundness, approving or rejecting work, drafting or rewriting legal text, scoring individuals, replacing intake or contract lifecycle tools.
