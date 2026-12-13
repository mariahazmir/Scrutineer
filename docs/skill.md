---
name: scrutineer
description: Check whether a legal request in Jira Service Management is ready for lawyer review, and what is still missing, using the Scrutineer MCP tool.
---

# Scrutineer: is this legal request ready for review?

Scrutineer is a Forge app for Jira Service Management. Each legal team writes its own
"definition of ready" per request type: required attachments, fields, approvals, a reviewer,
a deadline, checks on the attached .docx draft, and checks against the rest of the site (earlier
requests with the same counterparty, linked work, who recorded an approval, the vendor list in
Assets, the playbook page). Scrutineer checks a request against it and says what is missing and
who owes it. It checks process steps only. It does not review legal content or give legal advice.

Whatever the tool returns goes to the AI client you connect, so that client's own terms apply to it.

This file describes the two MCP tools the app exposes, for any MCP client (Claude, VS Code and
others). Licence: same as the repository.

## Connect

1. A site or org admin turns the tools on: Atlassian Administration → Apps → Sites → your site →
   Connected apps → Scrutineer → Tools.
2. Add the server to your client:

   ```
   https://mcp.atlassian.com/forge/75d391fc-a296-4f17-a6e6-11d61c225e98
   ```

   For example, in Claude Code:
   `claude mcp add --transport http scrutineer https://mcp.atlassian.com/forge/75d391fc-a296-4f17-a6e6-11d61c225e98`
3. Sign in when the client opens Atlassian's OAuth screen, and choose the site.

The tool acts as you: it only answers about requests you can see in Jira. For a request you
cannot see, it gives the same answer as for one that does not exist.

## Tool: `run-scrutineering-check`

Atlassian adds the environment to the name outside production, so a development install lists it as
`run-scrutineering-check_development`. MCP clients see it marked read-only and idempotent.

Checks one request against its request type's definition of ready. Read-only: the result is
not saved to the ticket, and nothing is changed.

**Input**

| Name | Type | Notes |
|---|---|---|
| `issueKey` | string | The Jira issue key, for example `CLSD-8`. Required when calling over MCP: there is no "current issue" outside Jira. |

**Output** (JSON)

| Field | Meaning |
|---|---|
| `issueKey`, `requestType` | Which request, and its request type name |
| `overall` | `ready` or `attention` |
| `flagCount` | Number of open flags |
| `flags[]` | `{ check, reason, owedBy, fix, evidence? }` in the team's order. `owedBy` is a role (Requester, Preparer, Approver, Reviewer), never a person |
| `overridden[]` | `{ check, by, note }`: flags a reviewer accepted, with their note |
| `passed[]`, `notApplicable[]` | Check titles that passed; checks that did not apply, with why |
| `info[]` | Information-only notes, never a flag: a routing suggestion (for example "Send to senior counsel"), earlier requests with the same counterparty and how they ended, or that the playbook page changed since the rules were saved |
| `privacyMode` | When true, document text was not read |
| `persisted` | Always `false` |
| `lastSavedResultAt` | When the ticket was last checked from its panel, or null |
| `disclaimer` | "Scrutineer checks process steps only. It does not review legal content or give legal advice." |

On failure the tool returns `{ error, message, disclaimer }` instead. `error` is one of
`NOT_VISIBLE_OR_NOT_FOUND`, `NOT_A_REQUEST`, `NO_DEFINITION`, `NOT_CONFIGURED`,
`MISSING_INPUT` or `UNAVAILABLE`. Explain `message` to the user in plain words.

## Tool: `explain-definition-of-ready`

Listed as `explain-definition-of-ready_development` on a development install. Read-only.

Explains what "ready for lawyer review" means for a request type: each rule, who owes it and what
it requires. Use it for questions like "What does ready mean for an NDA?".

**Input** (give one)

| Name | Type | Notes |
|---|---|---|
| `requestTypeName` | string | A request type, for example `NDA`. Matches Jira's name or the definition's name, ignoring case |
| `issueKey` | string | A Jira issue key, to explain the rules for its request type |

**Output** (JSON): `{ requestType, version, rules[], disclaimer }`, where each rule is
`{ title, owedBy, enabled, plain }` and `plain` is one plain sentence. On failure it returns the same
`{ error, message, disclaimer }` shape as above, plus `NO_MATCH` (no request type matches the name)
and `SEVERAL_MATCHES` (`candidates` lists them; ask the user which one).

## How to answer with it

- Call `run-scrutineering-check` every time the user asks whether a request is ready or what is
  missing. Do not answer from memory or reuse an earlier result.
- Call `explain-definition-of-ready` when the user asks what a request type needs.
- Start with the result ("Ready", or "Needs attention" with the number of flags). Then list each
  flag as: what is missing, who owes it, how to fix it, in the order returned.
- Do not add checks, owners or fixes the tool did not return.
- Mention `info[]` items after the flags, and never call them flags.
- A reason may name another request key, or say "another request in this project" instead.
  Repeat either as it is. Do not look up, guess or describe which request it is.
- Refuse legal opinions, risk assessments and contract drafting. Scrutineer checks process steps
  only; a lawyer should answer those.
- Do not compare people or talk about anyone's performance.
- End with the `disclaimer` sentence.

## Example

> **User:** Is CLSD-6 ready for review?
>
> **Assistant:** Needs attention (3).
> - Quote attached: no attachment has "quote" in its filename. Owed by the Requester. Fix: attach the signed quote with "quote" in the filename.
> - …
>
> Scrutineer checks process steps only. It does not review legal content or give legal advice.
