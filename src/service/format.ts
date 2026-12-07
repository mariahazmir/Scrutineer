/**
 * The internal comment posted after an automatic run with flags (contracts/resolvers.md
 * "Trigger", FR-022). Plain text: one header line, one bullet per flag, then the process-only
 * line (Constitution I). Overridden and information-only outcomes are left out.
 */
import type { ReadinessResult } from '../engine/types';

export const PROCESS_ONLY_LINE = 'Scrutineer checks process steps only, not legal content.';

const trimStop = (text: string) => text.trim().replace(/\.$/, '');

export function formatInternalComment(result: ReadinessResult): string {
  const flags = result.outcomes.filter((o) => o.outcome === 'flag' && !o.info);
  const lines = [`Scrutineer: Needs attention (${result.flagCount})`];
  for (const flag of flags) {
    const owed = flag.owedBy ? ` (owed by ${flag.owedBy})` : '';
    lines.push(`• ${flag.title}: ${trimStop(flag.reason)}${owed}`);
  }
  lines.push(PROCESS_ONLY_LINE);
  return lines.join('\n');
}
