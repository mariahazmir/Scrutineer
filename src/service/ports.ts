/**
 * Everything the service layer needs from the outside world, in one object, so tests can
 * swap in fakes. `defaultPorts()` wires the real Forge adapters.
 */
import { getPageContentLength } from '../adapters/confluence';
import {
  canBrowseIssue,
  downloadAttachment,
  getDisplayNames,
  getIssue,
  getRemoteLinks,
  getIssueProperty,
  getSiteUrl,
  hasProjectPermission,
  setIssueProperty,
  type As,
  type IssueData,
  type RemoteLink,
} from '../adapters/jira';
import {
  addInternalComment,
  getApprovals,
  getPortalRequest,
  getRequest,
  listRequestTypes,
  type RequestTypeInfo,
} from '../adapters/jsm';
import { createStore, type Store } from '../adapters/store';
import {
  findAssets,
  getApprovers,
  getFieldChanges,
  getLinkedIssues,
  visibleIssueKeys,
  getPageVersion,
  getReporter,
  getUserGroups,
  searchCounterpartyRequests,
  type Actor,
  type FieldChange,
  type PageVersion,
} from '../adapters/context';
import type { ApprovalInfo, AssetRecord, LinkedIssue, OtherRequest } from '../engine/types';

export interface Ports {
  store: Store;
  getIssue(issueId: string, extraFields: readonly string[], as: As): Promise<IssueData>;
  getRequest(issueId: string, as: As): Promise<{ requestTypeId: string | null }>;
  /** The request as the viewer sees it on the portal, or null when they cannot see it. */
  getPortalRequest(issueKey: string, as: As): Promise<{ issueId: string; serviceDeskId: string } | null>;
  getApprovals(issueId: string, as: As): Promise<ApprovalInfo[] | null>;
  /** Attachment bytes, held in memory only (Constitution IV). Never called in privacy mode. */
  downloadAttachment(attachmentId: string, as: As): Promise<Uint8Array>;
  getRemoteLinks(issueId: string, as: As): Promise<RemoteLink[]>;
  getSiteUrl(as: As): Promise<string>;
  /** Text length of a Confluence page, or null if it is missing or hidden from the caller. */
  getPageContentLength(pageId: string, as: As): Promise<number | null>;
  setIssueProperty(issueId: string, key: string, value: unknown, as: As): Promise<void>;
  /** An issue property's value, or null when it was never set. */
  getIssueProperty(issueId: string, key: string, as: As): Promise<unknown>;
  /** Asked as the current user (research R7). */
  hasProjectPermission(projectKey: string, permission: string): Promise<boolean>;
  /** Agent-only comment after an automatic run with flags (FR-022). */
  addInternalComment(issueId: string, body: string, as: As): Promise<unknown>;
  /** Asked as the app for a given user: the Rovo fallback when asUser is not possible (R7). */
  canBrowseIssue(accountId: string, issueId: string): Promise<boolean>;
  getDisplayNames(accountIds: readonly string[], as: As): Promise<Record<string, string>>;
  listRequestTypes(serviceDeskId: string, as: As): Promise<RequestTypeInfo[]>;
  // Context checks (User Story 8)
  searchCounterpartyRequests(projectKey: string, counterpartyFieldId: string, as: As): Promise<OtherRequest[]>;
  getLinkedIssues(issueId: string, as: As): Promise<LinkedIssue[]>;
  /** The keys among these that the caller can see (FR-083). */
  visibleIssueKeys(keys: readonly string[], as: As): Promise<string[]>;
  getReporter(issueId: string, as: As): Promise<Actor | null>;
  getApprovers(issueId: string, as: As): Promise<Actor[]>;
  getFieldChanges(issueId: string, fieldId: string, as: As): Promise<FieldChange[]>;
  getUserGroups(accountId: string, as: As): Promise<string[]>;
  getPageVersion(pageId: string, as: As): Promise<PageVersion | null>;
  findAssets(objectTypeName: string, name: string, as: As): Promise<AssetRecord[]>;
  /** The only clock in the app. The engine never reads it (Constitution III). */
  now(): Date;
}

export function defaultPorts(): Ports {
  return {
    store: createStore(),
    getIssue,
    getRequest,
    getPortalRequest,
    getApprovals,
    downloadAttachment,
    getRemoteLinks,
    getSiteUrl,
    getPageContentLength,
    setIssueProperty,
    getIssueProperty,
    hasProjectPermission,
    addInternalComment,
    canBrowseIssue,
    getDisplayNames,
    listRequestTypes,
    searchCounterpartyRequests,
    getLinkedIssues,
    visibleIssueKeys,
    getReporter,
    getApprovers,
    getFieldChanges,
    getUserGroups,
    getPageVersion,
    findAssets,
    now: () => new Date(),
  };
}
