# Scrutineer

Scrutineer tells an in-house legal team whether a **Request** is ready for a lawyer, by checking it
against the team's own **Definition of ready** and what the rest of the site already knows. It
checks process, never law.

## Requests and rules

**Request**:
One piece of legal work raised in Jira Service Management, such as a contract review or an NDA.
_Avoid_: Ticket, issue, case, matter

**Definition of ready**:
The ordered set of **Checks** a **Request** of one request type must pass before a lawyer takes it.
Every change makes a new version.
_Avoid_: Checklist, ruleset, template

**Check**:
One rule in a **Definition of ready**, such as "a signed quote is attached" or "no placeholder text
in the draft".
_Avoid_: Test, validation, rule (when meaning a single check)

**Context check**:
A **Check** that compares the **Request** with other things on the site: other **Requests**, linked
work, approvals, Confluence pages or Assets records.
_Avoid_: Cross-check, graph check

**Information-only check**:
A **Check** that reports something worth knowing but never gives a **Flag** and has no **Owner**.
_Avoid_: Soft check, warning

## Running and results

**Run**:
One evaluation of every **Check** in a **Definition of ready** against one **Request** at one moment.
_Avoid_: Scan, scrutineering check (for the event), check (as a noun for the event)

**Result**:
What a **Run** produces: an overall state of Ready or Needs attention, and one **Outcome** per
**Check**.
_Avoid_: Report, score, verdict

**Outcome**:
What one **Check** gives in a **Run**: Pass, **Flag**, Not applicable or Overridden.
_Avoid_: Status, finding

**Flag**:
An **Outcome** saying something is missing or wrong, with a reason, an **Owner**, a fix hint and,
where possible, evidence. "Could not verify" is a **Flag** whose source could not be read.
_Avoid_: Error, failure, issue

**Owner**:
The role that owes the fix for a **Flag**: Requester, Preparer, Approver or Reviewer.
_Avoid_: Assignee, responsible person

**Override**:
A reviewer's decision to accept a **Flag**, with a required note, kept with name and time across
later **Runs**.
_Avoid_: Waiver, dismissal, exception

**Readiness gate**:
An optional workflow step an admin adds that lets a **Request** move to its lawyer only when its
latest **Result** is Ready.
_Avoid_: Blocker, hard stop

**Privacy mode**:
A setting under which no **Run** opens attachments, so checks that need a draft's text give Not
applicable.
_Avoid_: Safe mode, restricted mode
