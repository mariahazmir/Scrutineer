# Setting up Scrutineer

From install to a first check in about 10 minutes. You need a Jira Service Management site where
you are a Jira admin. Rovo is needed only for the agent (step 6).

Scrutineer checks whether a legal request is ready for a lawyer to review: the paperwork, fields,
approvals and draft. It never judges legal content.

## 1. Install (1 minute)

Open the install link and pick your site:

**Install link:** `<added before submission, T100>`

Jira asks you to approve the app's permissions. They are listed in the README under "Privacy".

## 2. A legal project (2 minutes)

Skip this if you already run legal intake in Jira Service Management.

1. **Projects → Create project → Service management → Legal** (the legal service template). Name
   it, for example, _Commercial Legal Service Desk_. The template brings the request type
   **Request a contract review**, the **Party Name** field and the status **In Review By Legal**.
2. In **Project settings → Request types**, create two more request types on the same work type
   as _Request a contract review_: **NDA** and **Employment contract**.

## 3. One field (2 minutes)

The vendor rules compare the contract value with a finance threshold, so the project needs a
number field for it.

1. **Jira settings → Work items → Fields → Create new field → Number**, named **Contract value**.
2. Add it to the legal project's screens: in the project's **work type layout** for _Request a
   contract review_, drag _Contract value_ into the fields. Check that **Party Name**, **Due date**
   and **Assignee** are in the layout too.

Optional: a user-picker field **Legal reviewer**. Without it, the assignee counts as the reviewer.

## 4. Configure Scrutineer (3 minutes)

**Jira settings → Apps → Scrutineer.**

1. **Legal service project**: your legal project. Save.
2. **Status that starts an automatic check**: _In Review By Legal_. **Time zone for deadlines**:
   yours. Save.
3. Under the request types, click **Use a preset** and pick:

   | Request type              | Preset                 | Map                                                            |
   | ------------------------- | ---------------------- | -------------------------------------------------------------- |
   | Request a contract review | Vendor contract review | Contract value → _Contract value_, Counterparty → _Party Name_ |
   | NDA                       | NDA                    | Counterparty → _Party Name_                                    |
   | Employment contract       | Employment contract    | Counterparty → _Party Name_                                    |

   Map _Legal reviewer_ too if you created it. Each request type then shows **Set up · Version 1**.
   Open **Edit** on any of them to see or change its rules.

## 5. Demo requests (2 minutes)

The seeder raises three requests with their fields and draft documents. It needs Node.js 22+, a
clone of this repository and an [Atlassian API token](https://id.atlassian.com/manage-profile/security/api-tokens)
for your own account. The token stays in your shell; nothing is saved.

```powershell
git clone <repository URL>
cd scrutineer
$env:JIRA_SITE = 'your-site.atlassian.net'
$env:JIRA_EMAIL = 'you@example.com'
$env:JIRA_API_TOKEN = '<your token>'
node scripts/seed-demo.mjs --project <KEY>
node scripts/seed-demo.mjs --project <KEY> --apply
```

The first command is a dry run that shows what it will do. If your request types or fields have
other names, pass `--vendor-type`, `--nda-type`, `--employment-type`, `--counterparty-field`,
`--value-field` or `--reviewer-field`. Running it again reuses the same requests.

Without Node: raise the three requests from the portal yourself and attach the drafts from
`tests/fixtures/docs/`, with the values below.

| Demo     | Request type              | Values                                                                  | Attachment                            |
| -------- | ------------------------- | ----------------------------------------------------------------------- | ------------------------------------- |
| LEGAL-12 | Request a contract review | Party Name _Acme Ltd_, Contract value _120000_, due in 5 days, assigned | `Draft_v3.docx`                       |
| LEGAL-13 | NDA                       | Party Name _Globex Corporation_, due in 12 days, assigned               | `Mutual_NDA_Globex.docx`              |
| LEGAL-14 | Employment contract       | Party Name _Jordan Lee_, due yesterday, nobody assigned                 | `Employment_contract_Jordan_Lee.docx` |

## 6. What you should see

Open each request in Jira and find the **Scrutineer** panel (or the **Readiness** item in the
right-hand column). Click **Run check**.

| Request  | Result                  | Why                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| -------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| LEGAL-12 | **Needs attention (7)** | No signed quote attached (Requester). 120,000 is above 50,000 and no finance approval is recorded (Approver). `[VENDOR]` is still in Draft_v3, with the paragraph number (Preparer). Draft_v4 names Globex Corporation, the counterparty of another request (Preparer), and says 150,000 where the request says 120,000 (Preparer). The earlier NDA request for Acme Ltd was declined, so it does not count (Requester). The linked procurement request was closed as Rejected (Requester). Below the flags, information only: the earlier requests with Acme Ltd |
| LEGAL-13 | **Ready**               | Everything is in place                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| LEGAL-14 | **Needs attention (2)** | The due date has passed (Requester). Nobody is reviewing it (Preparer)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

Things to try next:

- **Override** a flag on LEGAL-12 with a note, such as "CFO approved by phone". The result keeps
  the name, time and note, and re-running keeps the override.
- **Automatic check**: move a request to _In Review By Legal_. Scrutineer checks it within a
  few minutes and, if anything is missing, adds one internal comment that customers can't see.
- **Customer portal**: open LEGAL-12 in the portal. **Still needed from you** lists only what the
  requester owes, with the fix hints.
- **Search**: JQL `scrutineerState = "attention"` or `scrutineerFlags > 0`.
- **Rovo**: open Rovo chat, pick the **Scrutineer** agent and ask "Is LEGAL-14 ready for review?"
  (use your request's key). Ask "Is the indemnity clause acceptable?" and it declines: process
  only.
- **Insights**: the Insights tab on the settings page counts flags by request type and by check,
  never by person.
- **Schedules check**: in the vendor definition, **Add a check → Referenced schedules attached**.
  LEGAL-12's draft refers to Schedule 1 and Schedule 2 and neither is attached, so it flags them.

## Optional extras

- **Readiness gate**: in a company-managed workflow, add the validator **Scrutineer readiness
  gate** to the transition that hands work to a lawyer. The transition then goes through only
  when the latest check is Ready for review and nothing changed since.
- **Jira Automation**: add the step **Run Scrutineer check** to any rule. Later steps can use
  `{{fetchedScrutineerReadiness.overall}}`, `.flagCount`, `.flaggedChecks` and `.disclaimer`.
  The step runs as the app, so its result never names another request. Jira asks you to
  connect the app the first time.
- **MCP**: a site admin can turn on Scrutineer's tools for external AI clients. Results then
  go to the AI client each user connects. See [docs/skill.md](skill.md).

## If something looks wrong

| You see                                          | Do this                                                                                  |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| "No definition of ready"                         | The request type has no preset applied yet (step 4)                                      |
| "Scrutineer is not set up yet" in the panel      | Choose the legal project in the settings (step 4.1)                                      |
| Contract value check flags on LEGAL-12           | The _Contract value_ field is not on the screen, so the seeder could not set it (step 3) |
| The seeder says it could not set the demo fields | Add the named field to the request type's layout (step 3), then run it again             |
| Placeholder check shows N/A                      | Privacy mode is on. Turn it off in the settings to let Scrutineer read drafts            |
