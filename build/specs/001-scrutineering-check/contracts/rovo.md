# Contract: Rovo Actions, Agent and MCP Tool

Manifest keys must be verified against the Forge CLI 14.x template (research R6).

## Action `run-scrutineering-check`

| Property | Value |
|---|---|
| actionVerb | `GET` |
| description | "Checks whether a Jira Service Management legal request is ready for lawyer review against its team's definition of ready. Returns Ready or Needs attention with a reason and an owner for each missing item. Checks process steps only, never legal content." |
| inputs | `issueKey` (string, required): "The Jira issue key, for example LEGAL-12" |

**Output** (JSON, kept small):

```json
{
  "issueKey": "LEGAL-12",
  "overall": "attention",
  "flagCount": 3,
  "requestType": "Vendor contract review",
  "flags": [
    { "check": "Quote attached", "reason": "No attachment name contains \"quote\".", "owedBy": "Requester", "fix": "Ask the requester to attach the signed quote." }
  ],
  "overridden": [ { "check": "...", "by": "Dana R.", "note": "..." } ],
  "passed": ["Contract value filled", "Reviewer assigned", "Deadline set"],
  "notApplicable": [],
  "privacyMode": false,
  "persisted": false,
  "lastSavedResultAt": "2026-12-15T10:02:11+08:00",
  "disclaimer": "Scrutineer checks process steps only. It does not review legal content or give legal advice."
}
```

**Errors** (returned as normal output with `error`, so the agent can explain them):
`NOT_VISIBLE_OR_NOT_FOUND` (it must not say which one, FR-064), `NOT_A_REQUEST`,
`NO_DEFINITION` (with the request type name), `NOT_CONFIGURED`.

## Action `explain-definition-of-ready`

| Property | Value |
|---|---|
| actionVerb | `GET` |
| inputs | `issueKey` (string, optional), `requestTypeName` (string, optional). At least one is required |

**Output**: `{ requestType, rules: [{ title, owedBy, enabled, plain: "Requires an attachment whose name contains 'quote'" }] }`.
Requests by `requestTypeName` match case-insensitively by prefix. If several types match, the
output returns `candidates[]`.

## Agent `scrutineer-agent`

- **Name**: Scrutineer
- **Description**: "Tells you if legal work is ready for lawyer review, and what is missing."
- **Conversation starters**: "Is LEGAL-12 ready for review?", "What does ready mean for an
  NDA?", "What's still missing on LEGAL-14 and who owes it?"
- **Prompt rules** (FR-062/063):
  1. Always call `run-scrutineering-check` before answering a readiness question. Never guess.
  2. Report the overall result first, then each flag as "what is missing — who owes it — how to
     fix". Keep the order the action returns.
  3. Never state an outcome the action did not return. If the action returns an error, explain
     it plainly.
  4. Refuse legal opinions, risk assessments, clause interpretation and drafting. Reply:
     "I check process steps only, not legal content. A lawyer should answer that." Then offer a
     readiness check.
  5. End readiness answers with the disclaimer sentence.
  6. Do not mention individuals' error rates or compare people.

## MCP tool (stretch, `rovo:mcp` → `scrutineer-mcp`)

- `tools: [run-scrutineering-check]`, the same action and output as above.
- Requires `app.rovo` metadata. A site admin must turn on external MCP. The endpoint is
  `https://mcp.atlassian.com/forge/<appId>` (VERIFY).
- Ship `docs/skill.md`: tool purpose, input, output fields and the process-only disclaimer.
