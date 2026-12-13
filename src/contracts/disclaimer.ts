/**
 * The one disclaimer (FR-086, decision Q28), shown on the panel, the admin page, the internal
 * comment, the customer portal, the Automation step's output, the readiness gate's message and the
 * agent and MCP replies. No imports: the panel and admin bundles import this file directly.
 * manifest.yml cannot import it, so tests/unit/contracts/disclaimer.test.ts keeps the gate's copy
 * in step. The agent's refusal line (prompt rule 4) is separate.
 */
export const DISCLAIMER =
  'Scrutineer checks process steps only. It does not review legal content or give legal advice.';

/** The customer portal's "as of" line (FR-087). `when` is a date the viewer reads. */
export function portalAsOf(when: string): string {
  return `As of ${when}, when Scrutineer last checked the paperwork on this request.`;
}
