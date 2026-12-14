# Privacy

Scrutineer is a Forge app for Jira Service Management. It checks whether a legal request is ready
for review. This page says what it reads, what it keeps, who sees the results and how to reach
the developer. Scrutineer checks process steps only. It does not review legal content or give
legal advice.

## Where it runs

Scrutineer runs on Atlassian Forge, inside Atlassian's cloud. Its own code calls no outside
service and no AI model: it calls only your site's Jira, Jira Service Management, Assets and
Confluence APIs. The developer has no access to your site or your data.

## What it reads

Only what the rules for a request type need, on each check:

- **The request**: its fields, status, assignee and attachment names and dates.
- **Draft documents** (.docx), to look for placeholder text, party names, amounts, signature
  blocks and schedules. The text is read, checked and dropped. **Privacy mode** (in the settings)
  stops Scrutineer opening attachments at all.
- **Approvals** on the request and who recorded them.
- **Other requests in the same legal project**, for the checks that compare a request with the
  rest of the project (earlier requests, other deals' names, linked work).
- **Linked Confluence pages**: their length only; the text is discarded. The playbook page: its
  title and last edit date only.
- **Assets objects** matching the counterparty, when an admin adds that check.

Each result records which kinds of data it read.

## What it keeps

All in Forge storage on your site, and in Jira itself:

| What                                                                                                                                                                                                                                                                                                 | Where                                            | For how long                                          |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ----------------------------------------------------- |
| Settings and the rules for each request type, with who last saved them (an Atlassian account ID)                                                                                                                                                                                                     | Forge storage                                    | Until an admin changes them or the app is uninstalled |
| The latest result for each request, and up to 10 earlier ones: outcome of each check, a reason of at most 400 characters, evidence of at most 200 characters (for example a filename or a paragraph number), the keys of other requests a reason names, when it ran and, for manual runs, who ran it | Forge storage                                    | Until the app is uninstalled                          |
| Overrides: who overrode a flag, when, and their note (up to 500 characters)                                                                                                                                                                                                                          | Forge storage                                    | Until the app is uninstalled                          |
| Insights: daily counts by request type and by check, never by person                                                                                                                                                                                                                                 | Forge storage, 31 daily buckets                  | About 30 days, then overwritten                       |
| A summary on the request (state, number of flags, time checked), so Jira can search it                                                                                                                                                                                                               | Jira issue property `scrutineer.readiness`       | As long as the request exists                         |
| One internal comment after an automatic check that found something missing                                                                                                                                                                                                                           | Jira, as an internal comment customers can't see | As long as the request exists                         |

**Known limitation:** nothing is deleted automatically yet. Results and overrides stay until the
app is uninstalled, when Forge removes the app's storage. Deleting a request in Jira does not yet
delete its stored result.

## Who sees results

- **In Jira**, people who can see the request see its result in the Scrutineer panel. When a
  result names another request, each viewer sees its details only if Jira lets them see that
  request; otherwise it says "another request in this project".
- **Checks that run as the app** (the automatic check at handoff, the Automation step, and the
  Rovo agent when Rovo gives it no user sign-in) never store or repeat another request's details.
- **In the customer portal**, the requester sees only the items they owe and how to fix them.
- **Rovo**: when someone asks the Scrutineer agent about a request, the result goes to Rovo's
  models to write the answer, under Atlassian's terms for Rovo.
- **MCP**: if a site admin turns on Scrutineer's tools for external AI clients, results go to the
  AI client each user connects, under that client's terms.

## Contact

Questions about privacy: open an issue at <https://github.com/mariahazmir/scrutineer/issues>. Do
not put personal or confidential details in a public issue; ask for a private contact instead.
