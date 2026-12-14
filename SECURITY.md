# Security

## Reporting a problem

If you find a security problem in Scrutineer, please report it privately through GitHub's
**Report a vulnerability** form on this repository (the **Security** tab). Please do not open a
public issue for it.

Include what you found, the steps to reproduce it and what an attacker could do with it. You
will get a reply within 7 days.

## Scope

In scope: the code in this repository and the Forge app built from it. Out of scope: Jira,
Confluence, Rovo, Forge and other Atlassian products; report those to Atlassian through
<https://www.atlassian.com/trust/security/report-a-vulnerability>.

## How Scrutineer is built to limit risk

- It runs on Atlassian Forge and calls no outside service.
- Checks run with the signed-in user's permissions wherever a user starts them. Runs made as the
  app never store or show another request's details.
- It stores short reasons and evidence only, never whole documents. See [PRIVACY.md](PRIVACY.md).
