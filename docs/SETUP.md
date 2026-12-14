# Setting up Scrutineer

From install to a first check in about 10 minutes. You need a Jira Service Management site where
you are a Jira admin. Rovo is needed only for the agent (step 7).

Scrutineer checks whether a legal request is ready for a lawyer to review: the paperwork, fields,
approvals and draft. It never judges legal content.

## 1. Install on Jira (1 minute)

Open the install link, pick your site and choose **Jira**:

**Install link:** `<added before submission, T100>`

Jira asks you to approve the app's permissions. They are listed in the README under "Privacy".

## 2. Install on Confluence too (1 minute)

An install link installs into one product at a time. Open the same link again, pick the same
site and choose **Confluence**. Scrutineer needs this only to read Confluence pages: the length
of pages linked to a request, and when the contract review playbook was last edited.

Skip it if your site has no Confluence. Those checks then say "Scrutineer isn't installed on
Confluence on this site" instead of a result.

## 3. A legal project (2 minutes)

Skip this if you already run legal intake in Jira Service Management.

1. **Spaces → Create space → Service management → Legal service management**, and choose
   **company-managed**. (Older sites say "Projects → Create project".) Name it, for example,
   _Commercial Legal Service Desk_. The template brings the request type
   **Request a contract review**, the **Party Name** field and the status **In Review By Legal**.
2. In **Project settings → Request types**, create two more request types on the same work type
   as _Request a contract review_: **NDA** and **Employment contract**.

## 4. One field (2 minutes)

The vendor rules compare the contract value with a finance threshold, so the project needs a
number field for it.

1. **Jira settings → Work items → Fields → Create new field → Number**, named **Contract value**.
2. Add it to the legal project's screens: in the project's **work type layout** for _Request a
   contract review_, drag _Contract value_ into the fields. Check that **Party Name**, **Due date**
   and **Assignee** are in the layout too. If the layout's field search does not find _Contract
   value_, add it in **Space settings → Screens** to the screen used by _Request a contract
   review_ instead.

Optional: a user-picker field **Legal reviewer**. Without it, the assignee counts as the reviewer.

## 5. Configure Scrutineer (3 minutes)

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

## 6. Demo requests (2 minutes)

The seeder raises three requests with their fields and draft documents, plus the context the
vendor rules compare against. It needs Node.js 22+, a clone of this repository and an
[Atlassian API token](https://id.atlassian.com/manage-profile/security/api-tokens) for your own
account. The token stays in your shell; nothing is saved. Run it before you add the optional
readiness gate: it closes two requests through the workflow, and the gate would stop them.

```powershell
git clone https://github.com/mariahazmir/scrutineer.git
cd scrutineer
$env:JIRA_SITE = 'your-site.atlassian.net'
$env:JIRA_EMAIL = 'you@example.com'
$env:JIRA_API_TOKEN = [Net.NetworkCredential]::new('', (Read-Host 'API token' -AsSecureString)).Password
node scripts/seed-demo.mjs --project <KEY> --space <SPACE KEY>
node scripts/seed-demo.mjs --project <KEY> --space <SPACE KEY> --apply
```

The first command is a dry run that shows what it will do. Running it again reuses what it
made. What it makes:

- **LEGAL-12, 13 and 14**: the three requests below, with their drafts. LEGAL-12 gets two drafts,
  Draft_v3 and the newer Draft_v4.
- **An earlier NDA request for Acme Ltd**, closed as Declined, and **"Onboard Acme Ltd as a
  supplier"**, linked to LEGAL-12 and closed as Rejected (or Declined where the site has no
  Rejected resolution). Moving them through _In Review By Legal_ starts Scrutineer's automatic
  check, so each may get an internal comment.
- **`--space KEY`**: a page "Contract review playbook" in that Confluence space. The seeder prints
  its URL for the playbook check. Leave the option out on sites without Confluence.
- **Assets** (sites with Assets only; skip with `--no-assets`): a **Vendor** object type, reusing
  one that exists or creating a _Vendors_ schema, with Acme Ltd (review expired), Globex
  Corporation and Initech (Suspended). Creating a schema needs an Assets admin.

If your request types or fields have other names, pass `--vendor-type`, `--nda-type`,
`--employment-type`, `--counterparty-field`, `--value-field` or `--reviewer-field`.

Without Node: raise the three requests from the portal yourself and attach the drafts from
`tests/fixtures/docs/`, with the values below. The context results for LEGAL-12 then differ: without
the earlier NDA request and the linked supplier request, those two checks do not flag.

| Demo     | Request type              | Values                                                                  | Attachment                            |
| -------- | ------------------------- | ----------------------------------------------------------------------- | ------------------------------------- |
| LEGAL-12 | Request a contract review | Party Name _Acme Ltd_, Contract value _120000_, due in 5 days, assigned | `Draft_v3.docx`, then `Draft_v4.docx` |
| LEGAL-13 | NDA                       | Party Name _Globex Corporation_, due in 12 days, assigned               | `Mutual_NDA_Globex.docx`              |
| LEGAL-14 | Employment contract       | Party Name _Jordan Lee_, due yesterday, nobody assigned                 | `Employment_contract_Jordan_Lee.docx` |

## 7. What you should see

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

**Two more context checks** (add them with **Add a check** in the vendor definition):

- **Playbook unchanged** (needs step 2 and `--space`): paste the playbook URL the seeder printed.
  Information only. Edit the page after saving the rules and the check notes that the rules may
  need a look.
- **Vendor listed in Assets** (sites with Assets): object type _Vendor_, status attribute
  _Status_ accepting _Approved_, expiry attribute _Review expires_. LEGAL-12 then flags that Acme
  Ltd's review date has passed. Scrutineer needs the Users role on the schema first (below). On a
  site without Assets the check is N/A: "Assets isn't available on this site".

## Optional extras

- **Let Scrutineer read Assets**: in **Assets → Object schemas**, open the schema with the Vendor
  object type, then **Schema configuration → Roles**. Add **Scrutineer** to **Object Schema
  Users**. Without it the Assets check says "Could not verify" and names this role.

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
| "No definition of ready"                         | The request type has no preset applied yet (step 5)                                      |
| "Scrutineer is not set up yet" in the panel      | Choose the legal project in the settings (step 5.1)                                      |
| Contract value check flags on LEGAL-12           | The _Contract value_ field is not on the screen, so the seeder could not set it (step 4) |
| The seeder says it could not set the demo fields | Add the named field to the request type's layout (step 4), then run it again             |
| "Scrutineer isn't installed on Confluence"       | Install it on Confluence as well (step 2)                                                |
| Assets check says "Could not verify"             | Give Scrutineer the Users role on the schema (Optional extras)                           |
| The seeder says the readiness gate refused       | Run it before adding the gate, or check that request in the panel and run it again       |
| Placeholder check shows N/A                      | Privacy mode is on. Turn it off in the settings to let Scrutineer read drafts            |
