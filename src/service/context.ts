/**
 * Read the context the context checks need (User Story 8, FR-073..FR-080), and only that.
 * Each source fails on its own: a source that cannot be read is null, so its checks say
 * "Could not verify" and the others still run.
 */
import type { As } from '../adapters/jira';
import { fieldText, normaliseName } from '../engine/normalise';
import type {
  ApprovalActor,
  CheckConfig,
  CheckConfigOf,
  DataKind,
  DefinitionOfReady,
  PlaybookPage,
  SnapshotContext,
} from '../engine/types';
import { SourceUnavailable } from '../errors';
import type { UnavailableSource } from '../engine/types';
import type { Ports } from './ports';
import { confluencePageId } from './snapshot';

const enabled = (definition: DefinitionOfReady | null): CheckConfig[] =>
  (definition?.checks ?? []).filter((c) => c.enabled);

function ofType<T extends CheckConfig['type']>(checks: CheckConfig[], type: T): CheckConfigOf<T>[] {
  return checks.filter((c) => c.type === type) as unknown as CheckConfigOf<T>[];
}

/** The counterparty field the context checks use (validation keeps it to one per definition). */
export function counterpartyField(definition: DefinitionOfReady | null): string | null {
  for (const c of enabled(definition)) {
    if (
      c.type === 'otherDealNames' ||
      c.type === 'priorRequest' ||
      c.type === 'counterpartyHistory' ||
      c.type === 'assetRecord'
    ) {
      return c.params.counterpartyFieldId;
    }
  }
  return null;
}

/**
 * Run one read; on failure give null so its checks say "Could not verify". When a whole product
 * is unusable (SourceUnavailable), note why in `unavailable` so the checks can say so instead.
 */
async function settle<T>(
  what: string,
  read: () => Promise<T>,
  unavailable?: Set<UnavailableSource>,
): Promise<T | null> {
  try {
    return await read();
  } catch (error) {
    if (error instanceof SourceUnavailable) unavailable?.add(error.source);
    else console.warn(`Could not read ${what}`, error);
    return null;
  }
}

async function approvalActors(
  check: CheckConfigOf<'approverAuthority'>,
  issueId: string,
  fields: Record<string, unknown>,
  reporter: { accountId: string; displayName: string; at: string } | null,
  as: As,
  ports: Ports,
): Promise<Omit<ApprovalActor, 'inGroup'>[]> {
  const { source, fieldId, approvedValues = [] } = check.params;
  if (source === 'jsm') {
    return (await ports.getApprovers(issueId, as)).map((a) => ({ ...a, via: 'jsm' as const }));
  }
  if (!fieldId) return [];
  const approved = new Set(approvedValues.map(normaliseName));
  if (!approved.has(normaliseName(fieldText(fields[fieldId])))) return []; // not approved now
  const changes = await ports.getFieldChanges(issueId, fieldId, as);
  const last = [...changes].reverse().find((c) => approved.has(normaliseName(c.to)));
  if (last) return [{ accountId: last.accountId, displayName: last.displayName, at: last.at, via: 'field' }];
  // Approved with no history: it was set when the request was raised.
  return reporter ? [{ ...reporter, via: 'field' }] : [];
}

export interface ContextResult {
  context: SnapshotContext;
  dataRead: DataKind[];
  /** Products found unusable on this run (FR-080, FR-088). */
  unavailable: UnavailableSource[];
}

/** Fetch every source an enabled context check needs, in parallel. */
export async function readContext(
  definition: DefinitionOfReady | null,
  issue: { id: string; key: string; projectKey: string; fields: Record<string, unknown> },
  as: As,
  ports: Ports,
): Promise<ContextResult | null> {
  const checks = enabled(definition);
  const cpField = counterpartyField(definition);
  const wantRequests = checks.some((c) =>
    ['otherDealNames', 'priorRequest', 'counterpartyHistory'].includes(c.type),
  );
  const wantLinks = checks.some((c) => c.type === 'linkedWorkActive');
  const approvers = ofType(checks, 'approverAuthority');
  const playbooks = ofType(checks, 'playbookCurrent');
  const assets = ofType(checks, 'assetRecord');
  if (!wantRequests && !wantLinks && approvers.length === 0 && playbooks.length === 0 && assets.length === 0) {
    return null;
  }

  const context: SnapshotContext = {};
  const dataRead: DataKind[] = [];
  const unavailable = new Set<UnavailableSource>();
  const counterparty = cpField ? fieldText(issue.fields[cpField]).trim() : '';

  const tasks: Promise<void>[] = [];
  if (wantRequests && cpField) {
    tasks.push(
      (async () => {
        context.otherRequests = await settle('other requests', () =>
          ports.searchCounterpartyRequests(issue.projectKey, cpField, as),
        );
        dataRead.push('otherRequests');
      })(),
    );
  }
  if (wantLinks) {
    tasks.push(
      (async () => {
        context.linkedIssues = await settle('linked issues', () => ports.getLinkedIssues(issue.id, as));
        dataRead.push('issueLinks');
      })(),
    );
  }
  if (approvers.length > 0) {
    tasks.push(
      (async () => {
        const reporter = await settle('the reporter', () => ports.getReporter(issue.id, as));
        context.reporterAccountId = reporter?.accountId ?? null;
        context.approvalActors = {};
        await Promise.all(
          approvers.map(async (check) => {
            const actors = await settle('approvals', () =>
              approvalActors(check, issue.id, issue.fields, reporter, as, ports),
            );
            const group = check.params.groupName?.trim().toLowerCase();
            context.approvalActors![check.id] =
              actors === null
                ? null
                : await Promise.all(
                    actors.map(async (a) => {
                      if (!group) return { ...a, inGroup: null };
                      const groups = await settle('groups', () => ports.getUserGroups(a.accountId, as));
                      return { ...a, inGroup: groups === null ? null : groups.some((g) => g.toLowerCase() === group) };
                    }),
                  );
          }),
        );
        dataRead.push('approvalHistory');
      })(),
    );
  }
  if (playbooks.length > 0) {
    tasks.push(
      (async () => {
        const siteUrl = await settle('the site URL', () => ports.getSiteUrl(as));
        context.playbookPages = await Promise.all(
          playbooks.map(async ({ params: { pageUrl } }): Promise<PlaybookPage> => {
            const id = siteUrl ? confluencePageId({ url: pageUrl }, siteUrl) : null;
            if (id === null || id === 'unknown') return { url: pageUrl, found: false };
            const page = await settle('the playbook page', () => ports.getPageVersion(id, as), unavailable);
            if (!page) return { url: pageUrl, found: false };
            const names = page.authorId ? ((await settle('names', () => ports.getDisplayNames([page.authorId], as))) ?? {}) : {};
            return {
              url: pageUrl,
              found: true,
              title: page.title,
              lastEdited: page.lastEdited,
              ...(names[page.authorId] ? { lastEditedBy: names[page.authorId] } : {}),
            };
          }),
        );
        dataRead.push('playbookPage');
      })(),
    );
  }
  if (assets.length > 0 && counterparty !== '') {
    tasks.push(
      (async () => {
        context.assetRecords = {};
        await Promise.all(
          assets.map(async (check) => {
            context.assetRecords![check.id] = await settle(
              'Assets',
              () => ports.findAssets(check.params.objectTypeName, counterparty, as),
              unavailable,
            );
          }),
        );
        if (!unavailable.has('assetsAbsent')) dataRead.push('assets');
      })(),
    );
  }
  await Promise.all(tasks);
  return { context, dataRead: [...new Set(dataRead)].sort(), unavailable: [...unavailable].sort() };
}
