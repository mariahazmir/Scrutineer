/**
 * Build the IssueSnapshot the engine evaluates (T036, T078). Fetches in parallel where it can
 * and reads only what an enabled check needs (plan.md Key Design Decision 2): fields the
 * definition references, approvals, .docx text and linked-page lengths. Document text lives in
 * the snapshot only, which is never stored (Constitution IV).
 */
import type { As, RemoteLink } from '../adapters/jira';
import { DocxError, extractParagraphs } from '../docx/extract';
import type {
  AttachmentMeta,
  CheckConfig,
  CheckType,
  DataKind,
  DefinitionOfReady,
  DocumentText,
  IssueSnapshot,
  LinkedPageInfo,
  Settings,
  SkippedDocument,
} from '../engine/types';
import { SourceUnavailable } from '../errors';
import type { UnavailableSource } from '../engine/types';
import { readContext } from './context';
import type { Ports } from './ports';
import { todayIn } from './time';

/** Field IDs an enabled check reads, sorted and without duplicates. */
export function referencedFields(definition: DefinitionOfReady | null): string[] {
  const ids = new Set<string>();
  for (const check of definition?.checks ?? []) {
    if (check.enabled) for (const id of fieldsOf(check)) ids.add(id);
  }
  return [...ids].sort();
}

function fieldsOf(check: CheckConfig): string[] {
  switch (check.type) {
    case 'requiredField':
    case 'partyNameMatch':
      return [check.params.fieldId];
    case 'approvalRecorded':
      return [check.params.fieldId, check.params.valueFieldId].filter(isString);
    case 'reviewerAssigned':
      return [check.params.reviewerFieldId].filter(isString);
    case 'deadline':
      return [check.params.dueFieldId || 'duedate'];
    case 'routingHint':
      return [check.params.valueFieldId].filter(isString);
    case 'otherDealNames':
    case 'priorRequest':
    case 'counterpartyHistory':
    case 'assetRecord':
      return [check.params.counterpartyFieldId];
    case 'fieldInDraft':
      return [check.params.fieldId];
    case 'approverAuthority':
      return [check.params.fieldId].filter(isString);
    default:
      return [];
  }
}

const isString = (v: unknown): v is string => typeof v === 'string' && v !== '';

/** True when an enabled check reads approvals from JSM. */
export function needsJsmApprovals(definition: DefinitionOfReady | null): boolean {
  return (definition?.checks ?? []).some(
    (c) => c.enabled && c.type === 'approvalRecorded' && c.params.source === 'jsm',
  );
}

const DOCUMENT_CHECKS: readonly CheckType[] = [
  'placeholderScan',
  'partyNameMatch',
  'signatureBlock',
  'referencedAttachments',
  'otherDealNames',
  'fieldInDraft',
];

/** True when an enabled check of one of these types is in the definition. */
function uses(definition: DefinitionOfReady | null, types: readonly CheckType[]): boolean {
  return (definition?.checks ?? []).some((c) => c.enabled && types.includes(c.type));
}

/** Research R8 limits. */
export const DOCX_MAX_FILES = 5;
export const DOCX_MAX_BYTES = 10 * 1024 * 1024;

const isDocx = (a: AttachmentMeta) => a.filename.toLowerCase().endsWith('.docx');

/**
 * Text of the newest .docx attachments, at most DOCX_MAX_FILES of at most DOCX_MAX_BYTES each.
 * Every other .docx is listed in `skipped` with a plain reason.
 */
async function readDocuments(
  attachments: readonly AttachmentMeta[],
  as: As,
  ports: Ports,
): Promise<{ documents: DocumentText[]; skipped: SkippedDocument[]; attempted: boolean }> {
  const candidates = attachments
    .filter(isDocx)
    .sort((a, b) => (a.created < b.created ? 1 : a.created > b.created ? -1 : 0));

  const toRead: AttachmentMeta[] = [];
  const early = new Map<string, string>();
  for (const a of candidates) {
    if (a.size > DOCX_MAX_BYTES) early.set(a.id, 'Larger than 10 MB.');
    else if (toRead.length >= DOCX_MAX_FILES) {
      early.set(a.id, `Only the ${DOCX_MAX_FILES} newest .docx files are read.`);
    } else toRead.push(a);
  }

  const read = await Promise.all(
    toRead.map(async (a): Promise<DocumentText | string> => {
      let bytes: Uint8Array;
      try {
        bytes = await ports.downloadAttachment(a.id, as);
      } catch (error) {
        console.warn(`Could not download attachment ${a.id}`, error);
        return 'The file could not be downloaded.';
      }
      try {
        return { attachmentId: a.id, filename: a.filename, paragraphs: extractParagraphs(bytes) };
      } catch (error) {
        return error instanceof DocxError ? error.message : 'The file could not be read.';
      }
    }),
  );
  const outcome = new Map(toRead.map((a, i) => [a.id, read[i]]));

  const documents: DocumentText[] = [];
  const skipped: SkippedDocument[] = [];
  for (const a of candidates) {
    const result = outcome.get(a.id) ?? early.get(a.id) ?? 'The file could not be read.';
    if (typeof result === 'string') {
      skipped.push({ attachmentId: a.id, filename: a.filename, reason: result });
    } else documents.push(result);
  }
  return { documents, skipped, attempted: toRead.length > 0 };
}

/**
 * The Confluence page ID a remote link points to on this site; "unknown" for a same-site wiki
 * link with no visible page ID (such as a short link); null for anything else.
 */
export function confluencePageId(link: RemoteLink, siteUrl: string): string | null | 'unknown' {
  let url: URL;
  let site: URL;
  try {
    url = new URL(link.url);
    site = new URL(siteUrl);
  } catch {
    return null;
  }
  if (url.host !== site.host) return null;
  const fromGlobal =
    link.applicationType === 'com.atlassian.confluence'
      ? /(?:^|&)pageId=(\d+)/.exec(link.globalId ?? '')?.[1]
      : undefined;
  if (fromGlobal) return fromGlobal;
  if (!url.pathname.startsWith('/wiki/')) return null;
  return (
    /\/pages\/(\d+)(?:\/|$)/.exec(url.pathname)?.[1] ??
    url.searchParams.get('pageId')?.match(/^\d+$/)?.[0] ??
    'unknown'
  );
}

/**
 * Length of every linked Confluence page on this site; null when the links cannot be read.
 * `unavailable` gets "confluenceNotInstalled" when Confluence refused because of that (FR-088).
 */
async function readLinkedPages(
  issueId: string,
  as: As,
  ports: Ports,
  unavailable: Set<UnavailableSource>,
): Promise<LinkedPageInfo[] | null> {
  try {
    const [links, siteUrl] = await Promise.all([
      ports.getRemoteLinks(issueId, as),
      ports.getSiteUrl(as),
    ]);
    const pages = links
      .map((link) => ({ url: link.url, pageId: confluencePageId(link, siteUrl) }))
      .filter((p): p is { url: string; pageId: string } => p.pageId !== null);
    return await Promise.all(
      pages.map(async ({ url, pageId }): Promise<LinkedPageInfo> => {
        let length: number | null;
        try {
          length = pageId === 'unknown' ? null : await ports.getPageContentLength(pageId, as);
        } catch (error) {
          if (!(error instanceof SourceUnavailable)) throw error;
          unavailable.add(error.source);
          length = null;
        }
        return length === null ? { url, found: false } : { url, found: true, contentChars: length };
      }),
    );
  } catch (error) {
    console.error('Could not read linked pages', error);
    return null;
  }
}

export interface SnapshotResult {
  snapshot: IssueSnapshot;
  definition: DefinitionOfReady | null;
}

/**
 * Resolve the request type and its definition, then read the issue (and approvals when
 * needed) in parallel. `today` is computed in the configured time zone.
 */
export async function buildSnapshot(
  issueId: string,
  settings: Pick<Settings, 'privacyMode' | 'timeZone'>,
  as: As,
  ports: Ports,
  now: Date,
): Promise<SnapshotResult> {
  const { requestTypeId } = await ports.getRequest(issueId, as);
  const definition = requestTypeId
    ? ((await ports.store.getDefinition(requestTypeId)) ?? null)
    : null;

  const wantApprovals = needsJsmApprovals(definition);
  const wantPages = uses(definition, ['linkedPage']);
  // Privacy mode: the content endpoint is never called (research R8).
  const wantDocuments = !settings.privacyMode && uses(definition, DOCUMENT_CHECKS);
  const unavailable = new Set<UnavailableSource>();
  const [issue, approvals, linkedPages] = await Promise.all([
    ports.getIssue(issueId, referencedFields(definition), as),
    wantApprovals ? ports.getApprovals(issueId, as) : Promise.resolve([]),
    wantPages ? readLinkedPages(issueId, as, ports, unavailable) : Promise.resolve([]),
  ]);
  const [docs, context] = await Promise.all([
    wantDocuments
      ? readDocuments(issue.attachments, as, ports)
      : Promise.resolve({ documents: [], skipped: [], attempted: false }),
    readContext(definition, issue, as, ports),
  ]);

  const dataRead: DataKind[] = ['fields', 'attachmentMeta'];
  if (wantApprovals) dataRead.push('approvals');
  if (docs.attempted) dataRead.push('documentText');
  if (wantPages && linkedPages !== null && linkedPages.length > 0) dataRead.push('linkedPage');
  if (context) dataRead.push(...context.dataRead);

  const snapshot: IssueSnapshot = {
    issueId: issue.id,
    issueKey: issue.key,
    projectKey: issue.projectKey,
    requestTypeId,
    statusId: issue.statusId,
    assigneeAccountId: issue.assigneeAccountId,
    fields: issue.fields,
    attachments: issue.attachments,
    approvals,
    linkedPages,
    documents: settings.privacyMode ? null : docs.documents,
    skippedDocuments: docs.skipped,
    today: todayIn(now, settings.timeZone),
    dataRead,
    ...(context ? { context: context.context } : {}),
  };
  for (const source of context?.unavailable ?? []) unavailable.add(source);
  if (unavailable.size > 0) snapshot.unavailable = [...unavailable].sort();
  return { snapshot, definition };
}
