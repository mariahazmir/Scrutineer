# Demo video script (T102)

Target length: 4:35, so it stays under 5 minutes (SC-010). Use royalty-free music only, kept low
under the voice. Upload to YouTube as public.

- **Tone:** upbeat and quick, like a race-weekend explainer. The F1 link is the frame (the name's
  origin, research/product-module-1.md). Use it at the open, at each turn and at the close, not in
  every line.
- **Pitch (decisions Q7):** Scrutineer catches the mistakes no single ticket can show you.
- **Hook (research module 4, VP1):** Approvals prove a click. Scrutineer proves the work is ready.
- **Mechanism (research module 1):** the Scrutineering Check. Say it once, at 1:05.
- **Preparer angle (research module 4, VP3):** ready the first time, without being policed.
- **Before/After/Bridge (research module 5, angle 3):** Thursday night versus Thursday morning.
- **Close (research module 3, Level 5):** Let lawyers review law, not paperwork. Scrutineer
  checks the work, not the lawyer.

## Rules for recording

- Show only what docs/SETUP.md lets a judge reproduce: the three seeded requests, the presets,
  the override, the portal, the agent and Insights. The dev site's keys (CLSD-…) are fine on
  screen. Say "the vendor request", not a key, so the voice-over still fits a judge's LEGAL-12.
- **The manual run is the live path** (constitution VII). Click **Run check** on camera. Show the
  automatic check's internal comment already posted; never wait for it live.
- **Rovo:** record the answer beforehand and use a take that quotes the panel correctly. Agent
  wording can vary, so never ad-lib it live.
- Say "on sites with Assets" whenever the Assets check is on screen.
- **Before recording, check these against their sources:**
  - BigHand 2026, 45% figure (research/legal-workforce-problems.md). Say "45% of firms", not
    "45% more time": module 3's wording of this figure is wrong.
  - CLOC 2026, flat headcount.
  - The Atlassian Williams Racing line is confirmed: title partnership announced 11 Feb 2025.
  - Drop anything you can't confirm.
- **Claims follow the T130 wording:**
  - "same inputs, same result";
  - Scrutineer's own code calls no outside service;
  - it checks process steps only.
- **Don't say** "revolutionise", "AI-powered contract review", "one platform for everything", or
  that we're the only tool at the checkpoint (research module 3, "Avoid"; decisions Q13).

## Script

| Time      | On screen | Voice-over |
| --------- | --------- | ---------- |
| 0:00–0:20 | Cold open: F1-style title card, "SCRUTINEERING". Cut to a quick sketch of a car in the inspection bay, an official with a checklist, and a green tick. | "Every race weekend, Atlassian's own F1 team, Atlassian Williams Racing, goes through scrutineering. Officials check the cars against the technical rules, before, during and after the race. They don't judge the driver; they make sure the car is legal to race. Legal work deserves the same check before it reaches a lawyer." |
| 0:20–0:45 | The vendor request for Acme Ltd, status **In Review By Legal**, every field filled in. Zoom in on Draft_v4: "Globex Corporation" in the parties clause. Quick cut to the NDA with Globex. | "This vendor contract for Acme is on its way to legal, and every field is filled in. But the draft names Globex, the other party on a completely different deal. Look at either ticket on its own and you'd never spot it. Approvals prove a click. Scrutineer proves the work is ready." |
| 0:45–1:05 | Two numbers on a bold card, each with its source. | "Legal teams are being asked for more with the same people. CLOC's 2026 survey found most in-house teams expect flat headcount, and in BigHand's 2026 survey, 45% of firms say they spend more time checking and verifying work. That's laps lost before the race even starts." |
| 1:05–1:25 | Diagram: Request → **Scrutineering check** → Lawyer, with the label "process, not law". Then the Scrutineer name in the title style. | "Meet Scrutineer. It lives in the Jira your business already uses and runs the Scrutineering Check on every legal request at the handoff. Everyone's building legal's front door. Scrutineer checks the handoff behind it. And like a real scrutineer, it checks the rules and never judges the driver: process, never law." |
| 1:25–1:45 | Jira settings → Apps → Scrutineer. **Use a preset** → Vendor contract review, map Contract value and Party Name, **Apply preset**. Show the rule list. | "Setting it up takes a preset. Pick the request type, map two fields, and that's your rulebook. Every rule says what ready means and who owes it. No code." |
| 1:45–2:50 | Back on the vendor request: **Run check**. **Needs attention (7)**. Scroll the flags slowly, highlighting each owner badge. | "Sam, the preparer, runs it in the garage before handing over: private, no scoreboard. Seven items, each with a reason, an owner and a fix." <br> Request flags: "No signed quote: the requester owes that. 120,000 is over the 50,000 threshold and there's no finance approval yet." <br> Draft flag: "A [VENDOR] placeholder still sitting in paragraph 14 of Draft 3." <br> Context flags, with a beat: "And here's what no single ticket can show you. Draft 4 names Globex, the counterparty on another request. It says 150,000 where the request says 120,000. The only earlier NDA request for Acme was declined, so none is on file. And the supplier onboarding request linked to this one was closed." <br> "Underneath, for information only: the earlier requests with Acme." |
| 2:50–3:10 | On the finance flag, click **Override**, type "CFO approved by phone", save. Show the name and time on the override. | "Sam knows the CFO approved by phone, so Sam overrides that flag with a note. It's named, timestamped and kept in the history. Scrutineer raises the flag; people make the call." |
| 3:10–3:25 | The customer portal: **Still needed from you**, showing only the requester's items. | "The requester sees exactly what they owe, right in the portal. No email chase." |
| 3:25–3:45 | Rovo chat with the Scrutineer agent (pre-recorded): "Is LEGAL-14 ready for review?" Two items, ending with the disclaimer. | "Lawyers can just ask. The Rovo agent runs the same check and reports what it found. It never makes up a flag, and ask it for legal advice and it politely says a lawyer should answer that. On purpose." |
| 3:45–4:00 | The NDA request: **Ready for review**, then the workflow's **Start review** transition with the optional readiness gate. | "When the rulebook is satisfied, it's ready to go. Thursday-night clean-up becomes a clean file on Thursday morning. And teams that want a hard stop can add the readiness gate to their workflow: no green light, no review." |
| 4:00–4:20 | README's Privacy section, the **Privacy mode** switch, then the architecture line (panel · admin page · portal · Rovo · MCP · Automation · trigger → one engine). | "Under the hood, every surface uses the same rules engine: same inputs, same result, and no AI model decides an outcome. It's built on Forge and calls only your site's own Jira, Service Management, Confluence and, on sites with Assets, Assets. Privacy mode keeps it out of attachments altogether." |
| 4:20–4:35 | The Insights tab: the **Caught incomplete at first check** headline, labelled as this site's figure. End on the title card. | "Insights shows how many requests were caught incomplete at their first check: this site's figure, by request type, never by person. Let lawyers review law, not paperwork. Scrutineer checks the work, not the lawyer." |

## Shot list

1. The title card "SCRUTINEERING" and a simple inspection-bay sketch. Use your own drawing or a
   licence-free graphic only: no F1 logos, team liveries or broadcast footage.
2. The vendor request with Draft_v4 open in the preview, the Globex line visible.
3. The NDA with Globex request.
4. A statistics card (built in any slide tool).
5. A diagram card: Request → Scrutineering check → Lawyer.
6. Admin page: the preset flow on a request type with no definition (LREH, or a fresh request
   type, so applying it is real).
7. The panel run on the vendor request, the full flag list, then the override.
8. The portal view of the vendor request.
9. The Rovo answer for the employment request (pre-recorded).
10. The NDA showing Ready, and the workflow with the gate.
11. README's Privacy section and the Privacy mode switch.
12. The Insights tab, then the end card.

## After recording

- Check that it's under 5:00 and has no copyrighted audio or F1 trademarks.
- Upload as **Public** on YouTube and put the link in build/submission/devpost.md (T103).
