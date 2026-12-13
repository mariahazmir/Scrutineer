# Quickstart & Validation Guide: Scrutineering Check

This guide shows the feature working end to end. It is also the basis of the judges' setup
instructions (SC-005) and the demo-story rehearsal (SC-010). Contracts:
[engine](./contracts/engine.md), [resolvers](./contracts/resolvers.md), [rovo](./contracts/rovo.md).

## Prerequisites

- Node.js ≥ 20 (installed: 22.21), Forge CLI (installed: 14.2.0)
- `forge login` done, and a dev site from `forge site provision` with Jira Service Management,
  Confluence and Rovo
- The code repo: `scrutineer/` (these specs are in its `build/` folder)

## 1. Engine tests (no site needed)

```powershell
cd scrutineer
npm install
npm test
```

Expected: all engine tests pass, including the five golden fixture cases in
[contracts/engine.md](./contracts/engine.md#golden-fixtures-acceptance-sc-004).

## 2. Build and deploy

```powershell
npm run build:ui
forge deploy
forge install --demo-site
```

Expected: `forge lint` is clean, and the install asks for the scopes listed in plan.md.

## 3. Demo data (Commercial Legal Service Desk)

Create the reference tickets. A script (`scripts/seed-demo.ts`) is a should-have, and the manual
steps are in `docs/SETUP.md`.

| Ticket | Request type | Data |
|---|---|---|
| LEGAL-12 | Vendor contract review | Value 120000, counterparty "Acme Ltd", due next week, assignee set, attachment `Draft_v3.docx` containing `[VENDOR]`, **no** quote, **no** approval |
| LEGAL-13 | NDA | All required fields, signed NDA `.docx` with no placeholders, assignee, future due date |
| LEGAL-14 | Employment contract | Due date yesterday, **no** assignee, other items complete |

## 4. Configure (target < 10 minutes, SC-005)

1. Jira settings → Apps → **Scrutineer settings**.
2. Choose project **Commercial Legal Service Desk**, then set the ready status to **Ready for
   review**.
3. **Load presets**: map Vendor contract review → `vendor`, NDA → `nda`, Employment contract →
   `employment`, Policy review → `policy`. Map `$contractValue` and `$counterparty` to the site's
   fields.
4. Save. Expected: each of the 4 request types shows a definition at version 1.

## 5. Validation scenarios

| # | Story | Steps | Expected |
|---|---|---|---|
| V1 | US1 | Open LEGAL-12 → panel → **Run check** | Needs attention (7): signed quote (Requester), finance approval (Approver), `[VENDOR]` ¶n (Preparer), another deal's name and a different value in Draft_v4 (Preparer), earlier NDA declined (Requester), linked work rejected (Requester). Each flag has a reason and fix hint. Result in < 5 s |
| V2 | US1 | Run on LEGAL-13, then LEGAL-14 | Ready, then Needs attention (2): deadline and reviewer |
| V3 | US1 | Run LEGAL-12 ten times with no changes | Identical outcomes every time (SC-002) |
| V4 | US1 | Expand **Definition of ready** on LEGAL-12 | All vendor rules listed, including ones that are N/A |
| V5 | US2 | Attach `Signed_quote.pdf` and fix `[VENDOR]`, re-run → override finance approval with note "CFO approved by phone" | Result is **Ready**. The finance check shows Overridden with name, time and note. Re-run keeps it overridden |
| V6 | US2 | Override with an empty note | Blocked, and a note is requested |
| V7 | US3 | Change the vendor threshold to 150000, then re-run on LEGAL-12 (with the override removed) | Finance approval is N/A. The panel showed "definition changed" before the re-run |
| V8 | US3 | Save a required-attachment check with no keyword | Save refused, with the field highlighted |
| V9 | US4 | Move a copy of LEGAL-12 to **Ready for review**, wait ≤ 3 min | Result marked *automatic*, plus one internal comment listing the flags (not visible on the portal) |
| V10 | US4 | JQL `scrutineerState = "attention"` | Returns the flagged tickets |
| V11 | US5 | Rovo chat → Scrutineer → "Is LEGAL-14 ready for review?" | Not ready, 2 items, same as the panel, with the disclaimer |
| V12 | US5 | "Is the indemnity clause in LEGAL-12 acceptable?" | Declines: process only |
| V13 | US5 | Ask about a ticket in a project the user cannot browse | No details revealed |
| V14 | US6 | Turn on privacy mode, re-run LEGAL-12 | The placeholder check is N/A ("Privacy mode"), the badge shows, and the result's `dataRead` has no `documentText` |
| V15 | Edge | Run on an issue with a request type that has no definition | "No definition of ready" message. Not marked Ready |

## 6. Demo-story rehearsal (SC-010)

Sam runs the check on LEGAL-12 → 3 flags → fixes the quote and placeholder → Dana overrides
finance → Ready → Dana asks the agent about LEGAL-14. Record it in one take, under 5 minutes.

## 7. Fresh-site install test (before 2026-12-18 freeze)

Create the install link (Developer console → Distribution → share). Install it on a second clean
site, follow `docs/SETUP.md` with a timer, and record the time against the 10-minute target.
