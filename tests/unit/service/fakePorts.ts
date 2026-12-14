import { vi } from 'vitest';
import { SourceUnavailable } from '../../../src/errors';
import type { As, IssueData, RemoteLink } from '../../../src/adapters/jira';
import { createStore, type KeyValueStore } from '../../../src/adapters/store';
import type { Actor, FieldChange, PageVersion } from '../../../src/adapters/context';
import type {
  ApprovalInfo,
  AssetRecord,
  DefinitionOfReady,
  LinkedIssue,
  OtherRequest,
  Settings,
} from '../../../src/engine/types';
import type { Ports } from '../../../src/service/ports';

export function memoryKv(): KeyValueStore & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>();
  return {
    data,
    get: async <T>(key: string) => structuredClone(data.get(key)) as T | undefined,
    set: async <T>(key: string, value: T) => void data.set(key, structuredClone(value)),
    delete: async (key: string) => void data.delete(key),
  };
}

export const SETTINGS: Settings = {
  projectKey: 'CLSD',
  serviceDeskId: '10',
  readyStatusId: '10050',
  privacyMode: false,
  timeZone: 'Asia/Shanghai',
  placeholderPatterns: [],
  updatedAt: '2026-12-08T09:00:00+08:00',
  updatedBy: 'admin',
};

export const ISSUE: IssueData = {
  id: '10012',
  key: 'CLSD-12',
  projectKey: 'CLSD',
  statusId: '10001',
  assigneeAccountId: null,
  attachments: [],
  fields: {},
};

export interface FakeOptions {
  settings?: Settings | null;
  requestTypeId?: string | null;
  definition?: DefinitionOfReady;
  issue?: Partial<IssueData>;
  approvals?: ApprovalInfo[] | null;
  /** Whether the current user is a service desk agent. Default true. */
  isAgent?: boolean;
  /** Attachment bytes by attachment ID. A missing ID makes the download fail. */
  files?: Record<string, Uint8Array>;
  remoteLinks?: RemoteLink[];
  /** Confluence page text lengths by page ID; null means missing or hidden. */
  pages?: Record<string, number | null>;
  /** Whether the context user can browse the issue, asked as the app. Default true. */
  canBrowse?: boolean;
  /** Issue keys the viewer can see; default every key asked about. "fail" makes the lookup throw. */
  visibleKeys?: string[] | 'fail';
  names?: Record<string, string>;
  requestTypes?: { id: string; name: string; issueTypeId: string }[];
  /** What the portal viewer sees: null when they cannot see the request. Default: the issue, desk 10. */
  portalRequest?: { issueId: string; serviceDeskId: string } | null;
  /** Stored issue properties by key. */
  properties?: Record<string, unknown>;
  // Context checks. A value of "fail" makes that read throw.
  otherRequests?: OtherRequest[] | 'fail';
  linkedIssues?: LinkedIssue[] | 'fail';
  reporter?: Actor | null;
  approvers?: Actor[];
  fieldChanges?: FieldChange[];
  groups?: Record<string, string[]>;
  pageVersions?: Record<string, PageVersion | null>;
  /** "absent": the site has no Assets; "noAccess": the app has no role on the schema. */
  assets?: AssetRecord[] | 'fail' | 'absent' | 'noAccess';
  /** Scrutineer is installed on Jira only: every Confluence read is refused (FR-088). */
  confluenceNotInstalled?: boolean;
  /** Successive values returned by now(). The last one repeats. */
  times?: string[];
}

export async function fakePorts(options: FakeOptions = {}) {
  const kv = memoryKv();
  const store = createStore(kv);
  if (options.settings !== null) await store.saveSettings(options.settings ?? SETTINGS);
  if (options.definition) await store.saveDefinition(options.definition);

  const times = [...(options.times ?? ['2026-12-10T02:00:00.000Z'])];
  const ports = {
    store,
    getRequest: vi.fn(async (_id: string, _as: As) => ({
      requestTypeId: options.requestTypeId === undefined ? '25' : options.requestTypeId,
    })),
    getIssue: vi.fn(async (_id: string, extraFields: readonly string[], _as: As): Promise<IssueData> => {
      const issue = { ...ISSUE, ...options.issue };
      const fields = Object.fromEntries(
        Object.entries(issue.fields).filter(([k]) => extraFields.includes(k)),
      );
      return { ...issue, fields };
    }),
    getPortalRequest: vi.fn(async (_key: string, _as: As) =>
      options.portalRequest === undefined ? { issueId: ISSUE.id, serviceDeskId: '10' } : options.portalRequest,
    ),
    getApprovals: vi.fn(async () => (options.approvals === undefined ? [] : options.approvals)),
    downloadAttachment: vi.fn(async (id: string) => {
      const bytes = options.files?.[id];
      if (!bytes) throw new Error(`no file ${id}`);
      return bytes;
    }),
    getRemoteLinks: vi.fn(async () => options.remoteLinks ?? []),
    getSiteUrl: vi.fn(async () => 'https://one-atlas-antp.atlassian.net'),
    getPageContentLength: vi.fn(async (id: string) => {
      if (options.confluenceNotInstalled) throw new SourceUnavailable('confluenceNotInstalled');
      return options.pages?.[id] ?? null;
    }),
    setIssueProperty: vi.fn(async () => {}),
    getIssueProperty: vi.fn(async (_id: string, key: string, _as: As) => options.properties?.[key] ?? null),
    hasProjectPermission: vi.fn(async () => options.isAgent ?? true),
    addInternalComment: vi.fn(async () => 'servicedesk' as const),
    canBrowseIssue: vi.fn(async () => options.canBrowse ?? true),
    visibleIssueKeys: vi.fn(async (keys: readonly string[], _as: As) => {
      if (options.visibleKeys === 'fail') throw new Error('bulk fetch failed');
      const visible = options.visibleKeys;
      return visible === undefined ? [...keys] : keys.filter((k) => visible.includes(k));
    }),
    getDisplayNames: vi.fn(async () => options.names ?? {}),
    listRequestTypes: vi.fn(async (_desk: string, _as: As) => options.requestTypes ?? []),
    searchCounterpartyRequests: vi.fn(async (_p: string, _f: string, _as: As) => {
      if (options.otherRequests === 'fail') throw new Error('search failed');
      return options.otherRequests ?? [];
    }),
    getLinkedIssues: vi.fn(async (_id: string, _as: As) => {
      if (options.linkedIssues === 'fail') throw new Error('links failed');
      return options.linkedIssues ?? [];
    }),
    getReporter: vi.fn(async (_id: string, _as: As) => (options.reporter === undefined ? null : options.reporter)),
    getApprovers: vi.fn(async (_id: string, _as: As) => options.approvers ?? []),
    getFieldChanges: vi.fn(async (_id: string, _f: string, _as: As) => options.fieldChanges ?? []),
    getUserGroups: vi.fn(async (accountId: string, _as: As) => options.groups?.[accountId] ?? []),
    getPageVersion: vi.fn(async (id: string, _as: As) => {
      if (options.confluenceNotInstalled) throw new SourceUnavailable('confluenceNotInstalled');
      return options.pageVersions?.[id] ?? null;
    }),
    findAssets: vi.fn(async (_t: string, _n: string, _as: As) => {
      if (options.assets === 'fail') throw new Error('assets failed');
      if (options.assets === 'absent') throw new SourceUnavailable('assetsAbsent');
      if (options.assets === 'noAccess') throw new SourceUnavailable('assetsNoAccess');
      return options.assets ?? [];
    }),
    now: vi.fn(() => new Date(times.length > 1 ? (times.shift() as string) : (times[0] as string))),
  } satisfies Ports;
  return { ports, kv, store };
}
