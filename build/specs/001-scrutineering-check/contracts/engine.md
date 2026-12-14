# Contract: Check Engine (pure)

Location: `src/engine/`. No imports from `@forge/*`, no I/O, no clock, no randomness
(Constitution III). Every caller (panel resolver, trigger, Rovo action, MCP tool) goes through
`runCheck` in the service layer, which calls this one function.

## Entry point

```ts
evaluate(input: {
  snapshot: IssueSnapshot;              // data-model.md
  definition: DefinitionOfReady | null; // null → overall "no-definition"
  settings: Pick<Settings, "privacyMode" | "placeholderPatterns">;
  overrides: Override[];                // active and inactive. The engine applies active ones
}): Omit<ReadinessResult, "runAt" | "trigger" | "runBy" | "engineVersion">
```

## Guarantees

1. **Deterministic**: the same input always gives the same output, compared field by field.
2. Outcomes come back in `definition.checks` order. Disabled checks are left out.
3. Every outcome has a non-empty `reason`. Every `flag` has `owedBy` and `fixHint` (FR-004,
   FR-005).
4. `overall`:
   - `snapshot.requestTypeId === null` → `not-a-request`, with no outcomes
   - `definition === null` → `no-definition`, with no outcomes
   - otherwise `attention` if any outcome is `flag`, else `ready`
5. `flagCount` = number of outcomes with `outcome === "flag"`. Overridden and info outcomes are
   not counted.
6. When `snapshot.documents === null` because of privacy mode, document checks return `na` with
   reason `"Privacy mode is on, so document text was not read."`.
7. When a data source is `null` for any other reason (unavailable), the dependent check returns
   `flag` with a reason starting `"Could not verify:"` (spec Edge Cases).

## Per-check rules

| Type | Pass | Flag | N/A |
|---|---|---|---|
| requiredAttachment | ≥ 1 attachment filename contains any keyword (case-insensitive) | none match | — |
| requiredField | field value is non-empty (not null, not `""`, not `[]`) | empty | — |
| approvalRecorded | approval required and an approved one is recorded | required and none recorded. Also flag when `condition=valueAbove` and the value field is empty ("value missing") | `valueAbove` and value ≤ threshold |
| reviewerAssigned | assignee or reviewer field set | neither set | — |
| deadline | due date exists and `dueDate >= today` | missing, or `dueDate < today` | — |
| latestVersion | newest matching attachment's filename contains `finalKeyword`, and exactly one does | newest isn't final, or 2 or more claim final | no matching attachments |
| linkedPage | every linked page found and `contentChars >= minContentChars` | any missing or too short | no linked pages |
| placeholderScan | no pattern matches in any scanned doc | one flag outcome listing every match (≤ 5 in `evidence`, then "+n more") | no .docx attached, or privacy mode |
| partyNameMatch | the normalised field value appears in the newest doc | not found | field empty, no docx, or privacy mode |
| signatureBlock | any marker found in the newest doc | none found | no docx, or privacy mode |
| routingHint | `info: true` outcome with the suggestion when high risk applies | never | otherwise |

Normalisation for name matching: lower-case, collapse whitespace, strip `.,;:'"()`.

## Golden fixtures (acceptance, SC-004)

| Fixture | Definition | Expected |
|---|---|---|
| `legal-12.json` vendor, $120k, no "quote" attachment, no approval, Draft_v3 contains `[VENDOR]`; Draft_v4 (newest) names LEGAL-13's Globex Corporation and says 150,000; earlier Acme NDA LEGAL-9 Declined; linked PROC-7 Rejected | preset `vendor` (with the FR-089 context checks) | `attention`, flagCount 7: `signed-quote`, `finance-approval`, `placeholders`, `other-deal-names`, `value-in-draft`, `earlier-nda`, `linked-work`; `approver-authority` N/A; `counterparty-history` information only |
| `legal-13.json` NDA complete | preset `nda` | `ready`, flagCount 0 |
| `legal-14.json` employment, due yesterday, no assignee | preset `employment` | `attention`, flagCount 2: `deadline`, `reviewer` |
| `legal-12` + active override on `finance-approval` | preset `vendor` | `attention`, flagCount 6, finance outcome `overridden` |
| `legal-12` with `documents: null` (privacy) | preset `vendor` | flagCount 4, `placeholders`, `other-deal-names` and `value-in-draft` outcome `na` |

## Context checks (added 9 Dec)

The engine stays pure: everything a context check reads arrives in `snapshot.context`, and
`playbookCurrent` also reads `CheckContext.definitionUpdatedAt` (the definition's `updatedAt`).
`assetRecord`, `linkedPage` and `playbookCurrent` also read `IssueSnapshot.unavailable` (T133,
FR-080, FR-088): see data-model.md for the reasons each gives.
Guarantees on top of the ones above:

- A context check names its source (a request key, a linked issue, a person, a page title or an
  Assets object key) in its reason or evidence (FR-081). It never comments on legal content.
- A source that is null gives "Could not verify: … could not be read." (Flag), except for the two
  information-only types, which give N/A.
- Names of 4 characters or fewer, and names that contain or are contained in this request's own
  counterparty, are never reported by `otherDealNames`.
- `evaluate` enforces lengths for every check type in one place (FR-084): reasons at most
  `REASON_MAX` (400) characters and evidence at most `EVIDENCE_MAX` (200), including the version
  without details. Longer text is cut at the last space that fits and ends with "…".
- A check whose reason or evidence names another request (FR-082, FR-083) returns `refs` (each
  named key, with the counterparty or summary it quotes) and `redacted` (the reason and evidence
  with no key, counterparty or summary, saying "another request in this project"). `evaluate`
  copies both onto the outcome, and supplies "This result refers to another request in this
  project." if a check sets `refs` without `redacted`. The engine never learns who is calling:
  the service decides which version to save or show. Runs made as the app keep only the version
  without details (`withoutOtherRequests` in src/service/redact.ts, applied in `runCheck`), so
  the stored result, its history, the internal comment and the agent's answer never carry them.
  The panel resolvers (`getPanelState`, `getHistory`, `runPanelCheck`) pass stored results through
  `forViewer`: one bulk fetch as the viewer for every named key, and an outcome naming any key the
  viewer cannot see shows its version without details. If the lookup fails, all such outcomes do.
  `refs` and `redacted` are never sent to the browser.
- Amounts match when they are equal to within 0.005 after reading separators, currency signs and
  k/m suffixes. Four-digit years and numbers below 100 without a currency sign are not amounts.
