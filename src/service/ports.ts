/**
 * Everything the service layer needs from the outside world, in one object, so tests can
 * swap in fakes. `defaultPorts()` wires the real Forge adapters.
 */
import { getPageContentLength } from '../adapters/confluence';
import {
  downloadAttachment,
  getIssue,
  getRemoteLinks,
  getSiteUrl,
  hasProjectPermission,
  setIssueProperty,
  type As,
  type IssueData,
  type RemoteLink,
} from '../adapters/jira';
import { addInternalComment, getApprovals, getRequest } from '../adapters/jsm';
import { createStore, type Store } from '../adapters/store';
import type { ApprovalInfo } from '../engine/types';

export interface Ports {
  store: Store;
  getIssue(issueId: string, extraFields: readonly string[], as: As): Promise<IssueData>;
  getRequest(issueId: string, as: As): Promise<{ requestTypeId: string | null }>;
  getApprovals(issueId: string, as: As): Promise<ApprovalInfo[] | null>;
  /** Attachment bytes, held in memory only (Constitution IV). Never called in privacy mode. */
  downloadAttachment(attachmentId: string, as: As): Promise<Uint8Array>;
  getRemoteLinks(issueId: string, as: As): Promise<RemoteLink[]>;
  getSiteUrl(as: As): Promise<string>;
  /** Text length of a Confluence page, or null if it is missing or hidden from the caller. */
  getPageContentLength(pageId: string, as: As): Promise<number | null>;
  setIssueProperty(issueId: string, key: string, value: unknown, as: As): Promise<void>;
  /** Asked as the current user (research R7). */
  hasProjectPermission(projectKey: string, permission: string): Promise<boolean>;
  /** Agent-only comment after an automatic run with flags (FR-022). */
  addInternalComment(issueId: string, body: string, as: As): Promise<unknown>;
  /** The only clock in the app. The engine never reads it (Constitution III). */
  now(): Date;
}

export function defaultPorts(): Ports {
  return {
    store: createStore(),
    getIssue,
    getRequest,
    getApprovals,
    downloadAttachment,
    getRemoteLinks,
    getSiteUrl,
    getPageContentLength,
    setIssueProperty,
    hasProjectPermission,
    addInternalComment,
    now: () => new Date(),
  };
}
