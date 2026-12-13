/** Output shapes of the Rovo actions (contracts/rovo.md). Kept small: the agent reads them. */
import type { Overall, OwedBy } from '../engine/types';
import { DISCLAIMER } from './disclaimer';

/** Every agent and MCP reply ends with the one disclaimer (FR-086). */
export const ROVO_DISCLAIMER = DISCLAIMER;

export type RovoErrorCode =
  | 'NOT_VISIBLE_OR_NOT_FOUND'
  | 'NOT_A_REQUEST'
  | 'NO_DEFINITION'
  | 'NOT_CONFIGURED'
  | 'MISSING_INPUT'
  /** explain-definition-of-ready: no request type matches the name given. */
  | 'NO_MATCH'
  /** explain-definition-of-ready: several do; `candidates` lists them. */
  | 'SEVERAL_MATCHES'
  | 'UNAVAILABLE';

export interface RovoError {
  error: RovoErrorCode;
  message: string;
  requestType?: string;
  candidates?: string[];
  disclaimer: string;
}

export interface RovoCheckOutput {
  issueKey: string;
  overall: Exclude<Overall, 'no-definition' | 'not-a-request'>;
  flagCount: number;
  requestType: string;
  flags: { check: string; reason: string; owedBy: OwedBy | null; fix: string | null; evidence?: string }[];
  overridden: { check: string; by: string; note: string }[];
  passed: string[];
  notApplicable: { check: string; reason: string }[];
  info: string[];
  privacyMode: boolean;
  persisted: false;
  lastSavedResultAt: string | null;
  disclaimer: string;
}

export interface RovoRule {
  title: string;
  owedBy: OwedBy | null;
  enabled: boolean;
  plain: string;
}

export interface RovoDefinitionOutput {
  requestType: string;
  version: number;
  rules: RovoRule[];
  disclaimer: string;
}
