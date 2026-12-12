# Decisions of 10 Dec 2026: Codegeist fit and legal review

A design interview (grilling) held on 10 Dec 2026, after the Phase 9b commit (`232127e`). It covers
how Scrutineer stands against the Codegeist 2026 brief and a review of the project against the
Official Rules, privacy law expectations and the product's own claims. Terms follow
[GLOSSARY.md](../../../GLOSSARY.md).

**Status**: all decisions taken; no questions are open. Constitution 2.0.0, the spec amendments
(FR-082 to FR-092, SC-011) and the plan's Complexity Tracking are written. The remaining work is
Phase 9c in `tasks.md` (T124 to T140).

The legal review was an engineering review, not legal advice.

## Where Scrutineer stood on 10 Dec

| Brief requirement or criterion | Status |
|---|---|
| Forge app integrating an Atlassian product | Met: Jira, JSM, Confluence, Assets, Rovo, MCP, Automation, about 10 Forge modules, no Forge LLM |
| Install link and setup instructions | At risk: `docs/SETUP.md` exists, T100 fresh-site test not run, no install link yet |
| Video, Devpost text, category and bonus write-ups | Not started (T102 to T104), `build/submission/` does not exist |
| Stage One theme fit ("Build with context", Teamwork Graph) | Weak while the pitch is "a checklist for one request"; the context checks of User Story 8 are the answer |
| Technological Implementation | Strong (20 check types, 528 tests, deterministic engine), but judges could see only the 3 seeded requests and no preset uses a context check |
| Design | Coherent; README stale ("Twelve kinds of check", no Assets scope) |
| Potential Impact | Weak: all statistics are vendor-sourced, no real user has seen it (T053) |
| Innovation | Under pressure from Harvey Intake (Oct 2026); "Nobody owns the checkpoint" was retracted in research |
| Bonuses | Best Agents and MCP qualify; one submission wins at most one bonus |

## Legal review findings

Three parallel reviews: the Official Rules (a binding contract on the entrant), privacy and security
claims against the code, and product wording and pitch claims.

| Severity | Finding | Decision |
|---|---|---|
| Could disqualify | 15 of 21 commits carry `Co-Authored-By: Claude`; Rules require the entry to be solely the entrant's work ("technical assistance" allowed) | Q16 |
| Could disqualify | Context checks and their demo data exist only on the dev site; Assets needs a paid plan; Confluence needs a second install | Q8, Q23, Q24 |
| Could disqualify | Eligibility facts only the entrant knows | Q20 |
| High | Automatic, Automation and Rovo-fallback runs search the project as the app; stored reasons and the internal comment name other requests to viewers who may not see them | Q12, Q21, Q22 |
| High | "Nothing leaves Atlassian" and "no AI models" are false: results go to Rovo's hosted models and, through MCP, to outside AI clients | Q13 |
| High | Retracted "Nobody owns the checkpoint" still in the video outline | Q13 |
| High | Portal says "when the legal team last checked this request" with no disclaimer | Q15, Q28 |
| Medium | Check titles read as legal conclusions ("NDA already in place", "Vendor approved in Assets") | Q15, Q27 |
| Medium | Untested comparative claims about named competitors; "same answer every time" is not true | Q13 |
| Medium | Evidence 200-character limit not enforced centrally; reasons uncapped; nothing is ever deleted | Q13, Q18 |
| Medium | No privacy policy, terms or security contact | Q18 |
| Medium | T053 quotes go to a public repo with no consent wording | Q19 |
| Low | Spec Kit files under `build/.specify` sit under the root MIT licence with no notice; Atlaskit is Apache-2.0 | Q17 |
| Low | Demo names Globex (CME trademark, *The Simpsons*), Initech (*Office Space*), request type "Ironclad" (a vendor) | Q14, Q30 |
| Low | Name collision: scrutineer.ai sells compliance readiness tooling | No action for the hackathon; trademark search before any commercial launch |
| Clean | No secrets in git history; admin checks run server-side; privacy mode holds on every path; insights never count people; test contracts are invented | — |

## Questions and answers

Each entry gives the question, the recommendation made at the time and the answer.

### Round 1: the idea against the brief

**Q1. Which story leads: readiness or context?** Recommended: context leads, process-not-law is
the trust argument. **Answer**: replaced by Q7.

**Q2. Keep the readiness gate and amend Principle II?** The gate blocks transitions, which
Principle II forbids. Recommended: keep it, amend the constitution (MAJOR, 2.0.0) and record it in
the plan's Complexity Tracking table. **Answer**: yes. Wording settled in Q22.

**Q3. Can a request's result name other requests?** Recommended: accept and document it.
**Answer**: yes at the time; replaced by Q12 and Q21 after the legal review.

**Q4. Apps for Business Teams, entering Best Agents and MCP, skipping Teamwork Graph and
Marketplace?** Recommended: yes. **Answer**: yes. The Teamwork Graph bonus is added by Q32 if the
Teamwork Graph check ships.

**Q5. Keep T053 user validation (12 Dec) as the top non-code task?** Recommended: yes; one real
quote beats any vendor statistic. **Answer**: yes.

**Q6. Canonical terms for Check, Run, Result, Outcome and Request?** Recommended: yes and start
GLOSSARY.md. **Answer**: yes. Correction found in the code: outcomes are Pass, Flag, Not applicable
and Overridden; "Information" is a kind of check, not an outcome.

### Round 2: is it a winning project?

Assessment given: a real contender for a top-3 place in Apps for Business Teams, held back by the
story, not the build.

**Q7. Is the pitch "Scrutineer catches the mistakes no single ticket can show you"?** Hero moment:
Acme's draft naming Globex, the counterparty on another request. Recommended: yes. **Answer**: yes.

**Q8. Should judges get the context story out of the box?** Extend `scripts/seed-demo.mjs` and
`docs/SETUP.md` (declined earlier NDA, cross-deal draft, self-approval, rejected linked request,
playbook page), add context checks to the vendor preset, Assets optional. Recommended: yes.
**Answer**: yes.

**Q9. Try Teamwork Graph, limited to one day?** Information only, manual and Rovo runs only.
Recommended: check the curated queries first, then decide. **Answer**: yes. See Q25 and Q31.

**Q10. Should Insights show an impact number?** Recommended: yes, one metric as the video's closing
figure. **Answer**: yes. Metric settled in Q26.

**Q11. Stay legal-only?** Recommended: yes, with one line on Devpost that the engine works for any
request type. **Answer**: yes.

### Round 3: legal review

**Q12. Hide other requests' details on app runs?** On trigger, Automation and Rovo-fallback runs,
context checks still flag but say "another request in this project", with no key, counterparty or
summary. Recommended: yes. **Answer**: yes.

**Q13. Make every claim accurate?** Privacy: "Scrutineer's own code calls no outside service or AI
model; results reach Rovo and, if an admin turns on MCP, the AI client a user connects."
Determinism: "same inputs, same result". Competitors: "on the product pages we read on 8 Dec 2026,
we found no…". Drop "Nobody owns the checkpoint". Enforce the evidence and reason length limits in
one place. Recommended: yes. **Answer**: yes.

**Q14. Rename the demo companies and keep marks out of the video?** Replace Acme, Globex and Initech
with invented names, rename the Ironclad request type, no F1 imagery, no competitor names on
screen. Recommended: yes. **Answer**: no. The demo names stay.

**Q15. Rename titles that sound like legal conclusions?**

| Today | New |
|---|---|
| NDA already in place | Earlier NDA request resolved |
| Vendor approved in Assets | Vendor listed in Assets |
| Approval recorded by the right person | Approval not recorded by the requester |
| Signed document attached | Document attached |
| Ready (label) | Ready for review |

Also one disclaimer everywhere and fix the portal's "legal team last checked" wording.
Recommended: yes. **Answer**: yes.

**Q16. Ask Devpost in writing about AI assistance, and disclose it on Devpost?** Recommended: yes.
**Answer**: no. The user's view: AI assistance is allowed, as mentioned in the briefing. Note: the
saved brief copies in `competition-brief/` contain no such statement; Rules line 133 allows
"technical assistance" where the work is "the result of the Entrant's ideas and creativity". Keep
the exact quote with the submission material if it is found in the build-session video or on
Devpost.

**Q17. Add third-party notices?** Spec Kit licence next to `build/.specify`, and
`THIRD-PARTY-NOTICES.md` for the Atlaskit, React and fflate code in the UI bundles. Recommended:
yes. **Answer**: yes.

**Q18. Short policy docs now, deletion code later?** `PRIVACY.md`, `TERMS.md` and `SECURITY.md`,
recording "no automatic deletion yet" as a known limitation. Recommended: yes. **Answer**: yes.

**Q19. Written consent for T053?** People approve their own quote, choose name, role only or
anonymous, confirm no client or employer confidential information, can withdraw before submission;
raw notes stay out of the public repo. Draft wording:

> I agree that Mariah Azmir Faizal may publish the quotes below, which I have approved, on GitHub,
> Devpost and a public video for Codegeist 2026, attributed as [name / role only / anonymous]. I
> have not shared client or employer confidential information. I can withdraw before [date] by
> emailing [address].

Recommended: yes. **Answer**: yes.

**Q20. Eligibility facts:** age of majority, not resident in an excluded country, no ties to
Atlassian, Devpost or any judge, no Atlassian funding, entering alone. **Answer**: confirmed.

### Round 4: follow-ups

Facts found for this round: Assets comes only with paid plans and needs the app to be given a role
on the schema; the install link installs into one product at a time and the manifest has no
multi-product setting, so Confluence reads return 403 without a second install; Teamwork Graph has
no curated query from an issue to its Confluence pages or people, runs only as the user and is in
Preview; only "Ready at first check" is stored today; the panel shows the last saved result to every
viewer; check titles are saved inside each definition.

**Q21. What should later viewers see from a stored result?** (a) accept; (b) always save without
other requests' details; (c) save which requests each outcome names and, when the panel opens, hide
the ones the viewer cannot see. Recommended: (c), in the service layer so the engine stays pure.
**Answer**: yes, (c).

**Q22. Amend the constitution to 2.0.0?** Principle II: "Flag by default. Block only through the
readiness gate an admin adds to a workflow." App-calls rule: "App calls may read other requests in
the same project for context checks. Results never show a person details of a request they cannot
see." Record both in the plan's Complexity Tracking table. Recommended: yes. **Answer**: yes.

**Q23. Assets optional on judge sites?** The seeder creates the Vendor schema only when Assets
exists; SETUP shows how to give the app the Users role; without Assets the check gives Not
applicable, "Assets isn't available on this site"; the video says "on sites with Assets".
Recommended: yes. **Answer**: yes.

**Q24. Make the Confluence install explicit?** A numbered SETUP step, and the linked-page and
playbook checks say the app isn't installed on Confluence instead of "Could not verify". No manifest
change. Recommended: yes. **Answer**: yes.

**Q25. Drop Teamwork Graph?** Recommended: yes, drop it. **Answer**: no. Teamwork Graph stays in
scope under the one-day limit of Q9. See Q31 and Q32.

**Q26. Impact number "caught incomplete at first check"?** The share of requests that needed
attention at their first check, by request type, from existing counters, shown as a headline in
Insights and presented as the demo site's figure. Recommended: yes. **Answer**: yes.

**Q27. Rename defaults only, with no migration?** New titles go into templates and presets; the
three saved definitions on the dev site are retyped in the admin page; "Ready for review" is a
display label, the stored value `ready`, JQL and gate expression stay. Recommended: yes.
**Answer**: yes.

**Q28. One disclaimer?** "Scrutineer checks process steps only. It does not review legal content or
give legal advice." One shared constant in the panel, admin page, internal comment, portal,
Automation output, gate message and Rovo and MCP replies; the agent's refusal line stays.
Recommended: yes. **Answer**: yes.

**Q29. Record and order the work in `tasks.md` as Phase 9c?** Order before the 18 Dec freeze:
1. Q12 and Q21 (privacy)
2. Q13, Q15, Q27 and Q28 (claims and wording)
3. Q8, Q23 and Q24 (seeder and setup)
4. Q17 and Q18 (notices and policy docs)
5. Q26 (impact number)

T053 alongside on 12 Dec. Recommended: yes. **Answer**: yes. Teamwork Graph (Q31) is added after
item 5.

**Q30. Keep logos and competitor names out of the video only?** Recommended: yes. **Answer**: no.
The user's reason: Atlassian sponsors Atlassian Williams Racing and the prizes name it, so a passing
F1 or Williams mention is fine. Competitor names and the Ironclad request type on screen stay as
decided in Q14.

### Round 5: Teamwork Graph

**Q31. What should the Teamwork Graph check show?** An information-only check on manual and Rovo
runs (as the user) listing Confluence pages related to the request, through a persisted Cypher
query; if that query can't be made to work within the day, fall back to the goals the request
supports (`jiraWorkItemGoals`). App runs give Not applicable with a reason. Last item before
freeze, limited to one day. Recommended: yes. **Answer**: yes.

**Q32. Enter the Teamwork Graph bonus if Q31 ships?** Entering more bonuses is allowed; one
submission wins at most one. Recommended: yes. **Answer**: yes.

### Round 6: constitution conflicts found while writing Phase 9c

**Q33. Add two more amendments to constitution 2.0.0?** Principle I limited checks to a list of
mechanical patterns that left out the context checks; Principle IV said data "MUST NOT be sent to
outside services", but the MCP tools pass results to the AI client a user connects. New wording:
Principle I allows comparing facts recorded elsewhere on the site (other requests, linked work,
who recorded an approval, page versions, Assets records) without judging them legally; Principle IV
says the app's own code uses only the Atlassian platform, and results may reach Rovo and, once an
administrator turns on MCP, the user's AI client, as summaries only, with the README saying where
results can go. Recommended: yes. **Answer**: yes.
