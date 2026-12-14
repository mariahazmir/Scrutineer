# Setting up Scrutineer

From install to a first check in about 10 minutes. You need a Jira Service Management site where
you are a Jira admin. Rovo is needed only for the agent (step 6).

Scrutineer checks whether a legal request is ready for a lawyer to review: the paperwork, fields,
approvals and draft. It never judges legal content.

## 1. Install on Jira and Confluence (1 minute)

Open the [install link](https://developer.atlassian.com/console/install/75d391fc-a296-4f17-a6e6-11d61c225e98?signature=AYABeGQoCcWUh%2BlpsrnvN%2FZqoBgAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBwcxVM6oMk1oz0OGOKcNm%2FAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDOV%2FO2UJEDGjHyhzfgIBEIA79QnbMyVA2W3KJYvfwpntNrAKWs3DegkGub5yCQpyd2kVXS7UaRyR4jo1xgzLA%2FInxfoXbgsCUPqazf8AB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFzit8dbBVstw%2Fffy%2FNaf1XAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMIYAB%2FW85yD9c7Dv1AgEQgDsnyTO1oHv%2FLVFRq5z9zCbgyvZzqVB6OWK1PhYbSmeHNPCe%2BxKIvPlOJBk0%2Bg1QeRGQDdF61%2FA4OUfcgAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAbhy25r0MiaS8nXZC%2B5mLt8AAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwn0%2BiRM8HTgfCrUBMCARCAO0DV0trYAaxUP9jfyU8qvPHNzfyl1hCxfb9zBNqexk6ONAHsk4xPkJCII8F1%2FlIlY6W0aLkEJDt3v0ZjAgAAAAAMAAAQAAAAAAAAAAAAAAAAAOCYd%2FL%2F06Bb8yb7%2BkMYJvj%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLcVEsFwql%2FbET1giPvi39hGMG05maY1nWJFeHC4iH0J16mnyx0bqGVwjIRtUbgjuMZNVt52hTyDFNzQjd32hOEf2U%3D&product=jira&product=confluence), click **Get app**, pick your site and keep both
**Jira** and **Confluence** ticked. Then click **Install** and approve the app's permissions.
They are listed in the README under "Privacy".

Scrutineer needs Confluence only to read Confluence pages: the length of pages linked to a
request, and when the contract review playbook was last edited. If your site has no Confluence,
untick it. Those checks then say "Scrutineer isn't installed on Confluence on this site" instead
of a result.

If the site opens on a "Select a template for your first space" page, skip it: go to
**Spaces → Create space** from the sidebar instead.

## 2. A legal project (2 minutes)

Skip this if you already run legal intake in Jira Service Management.

1. **Spaces → Create space → Service management → Legal service management**, and choose
   **company-managed**. (Older sites say "Projects → Create project".) Name it, for example,
   _Commercial Legal Service Desk_. The template brings the request type
   **Request a contract review**, the **Party Name** field and the status **In Review By Legal**.
2. In **Project settings → Request types**, create two more request types on the same work type
   as _Request a contract review_: **NDA** and **Employment contract**.

## 3. One field (2 minutes)

The vendor rules compare the contract value with a finance threshold, so the project needs a
number field for it.

1. **Jira settings → Work items → Fields → Create new field → Number**, named **Contract value**.
2. Add it to the legal project's screens: in the project's **work type layout** for _Request a
   contract review_, drag _Contract value_ into the fields. Check that **Party Name**, **Due date**
   and **Assignee** are in the layout too. If the layout's field search does not find _Contract
   value_, add it in **Space settings → Screens** to the screen used by _Request a contract
   review_ instead.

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

The seeder raises three requests with their fields and draft documents, plus the context the
vendor rules compare against. It needs Node.js 22+, a clone of this repository and an
[Atlassian API token](https://id.atlassian.com/manage-profile/security/api-tokens) for your own
account. The token stays in your shell; nothing is saved. Run it before you add the optional
readiness gate: it closes two requests through the workflow, and the gate would stop them.

```powershell
git clone https://github.com/mariahazmir/Scrutineer.git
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

**Two more context checks** (add them with **Add a check** in the vendor definition):

- **Playbook unchanged** (needs Confluence from step 1 and `--space`): paste the playbook URL the seeder printed.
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
| "No definition of ready"                         | The request type has no preset applied yet (step 4)                                      |
| "Scrutineer is not set up yet" in the panel      | Choose the legal project in the settings (step 4.1)                                      |
| Contract value check flags on LEGAL-12           | The _Contract value_ field is not on the screen, so the seeder could not set it (step 3) |
| The seeder says it could not set the demo fields | Add the named field to the request type's layout (step 3), then run it again             |
| "Scrutineer isn't installed on Confluence"       | Install it on Confluence as well (step 1)                                                |
| Assets check says "Could not verify"             | Give Scrutineer the Users role on the schema (Optional extras)                           |
| The seeder says the readiness gate refused       | Run it before adding the gate, or check that request in the panel and run it again       |
| Placeholder check shows N/A                      | Privacy mode is on. Turn it off in the settings to let Scrutineer read drafts            |
