/**
 * Everything the service layer needs from the outside world, in one object, so tests can
 * swap in fakes. `defaultPorts()` wires the real Forge adapters.
 */
import {
  getIssue,
  hasProjectPermission,
  setIssueProperty,
  type As,
  type IssueData,
} from '../adapters/jira';
import { addInternalComment, getApprovals, getRequest } from '../adapters/jsm';
import { createStore, type Store } from '../adapters/store';
import type { ApprovalInfo } from '../engine/types';

export interface Ports {
  store: Store;
  getIssue(issueId: string, extraFields: readonly string[], as: As): Promise<IssueData>;
  getRequest(issueId: string, as: As): Promise<{ requestTypeId: string | null }>;
  getApprovals(issueId: string, as: As): Promise<ApprovalInfo[] | null>;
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
    setIssueProperty,
    hasProjectPermission,
    addInternalComment,
    now: () => new Date(),
  };
}
