/**
 * "Still needed from you" on the customer portal (FR-025, added 9 Dec). Shows the requester the
 * open flags they owe on their own request, from the stored result: the check's title and its
 * fix hint, both written by the legal team for this purpose. Never the reasons, evidence,
 * overrides, other owners' items or the document text.
 *
 * Who sees it: Jira decides. The request is fetched as the viewer (customers may call Jira as
 * themselves), and a viewer who cannot see it gets nothing. Only requests in Scrutineer's own
 * service desk are answered.
 */
import { DISCLAIMER } from '../contracts/disclaimer';
import { defaultPorts, type Ports } from '../service/ports';

export interface PortalContext {
  extension?: { request?: { key?: unknown } };
}

export interface StillNeededItem {
  title: string;
  fix: string;
}

export interface StillNeededResponse {
  /** False when the request has not been checked yet, or is not Scrutineer's. */
  checked: boolean;
  /** When the stored result was produced (ISO). */
  checkedAt?: string;
  items: StillNeededItem[];
  /** The one disclaimer (FR-086). */
  disclaimer: string;
}

const ISSUE_KEY = /^[A-Z][A-Z0-9_]*-[1-9]\d*$/;
const NOTHING: StillNeededResponse = { checked: false, items: [], disclaimer: DISCLAIMER };

export async function stillNeeded(
  context: PortalContext | undefined,
  ports: Ports = defaultPorts(),
): Promise<StillNeededResponse> {
  const key = context?.extension?.request?.key;
  if (typeof key !== 'string' || !ISSUE_KEY.test(key)) return NOTHING;

  const settings = await ports.store.getSettings();
  if (!settings) return NOTHING;
  const request = await ports.getPortalRequest(key, 'user');
  if (!request || request.serviceDeskId !== settings.serviceDeskId) return NOTHING;

  const result = await ports.store.getResult(request.issueId);
  if (!result || (result.overall !== 'ready' && result.overall !== 'attention')) return NOTHING;

  const items = result.outcomes
    .filter((o) => o.outcome === 'flag' && !o.info && o.owedBy === 'Requester')
    .map((o) => ({ title: o.title, fix: o.fixHint ?? '' }));
  return { checked: true, checkedAt: result.runAt, items, disclaimer: DISCLAIMER };
}
