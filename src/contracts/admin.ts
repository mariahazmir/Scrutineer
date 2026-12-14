/**
 * Admin resolver payloads (contracts/resolvers.md, `jira:adminPage` → `scrutineer-settings`).
 * Pure types, shared by the resolver and the admin UI (ui/admin imports this with `import type`).
 */
import type { CheckConfig, DefinitionOfReady, PresetId, Settings } from '../engine/types';

export interface ProjectOption {
  key: string;
  name: string;
}

export interface StatusOption {
  id: string;
  name: string;
}

export interface FieldOption {
  id: string;
  name: string;
  type: string;
}

export interface RequestTypeRow {
  id: string;
  name: string;
  definition: { version: number; checkCount: number; enabledCount: number } | null;
}

export interface AdminState {
  settings: Settings | null;
  projects: ProjectOption[];
  /** Empty until a project is chosen. */
  requestTypes: RequestTypeRow[];
  /** Empty until a project is chosen. */
  statuses: StatusOption[];
}

/** What the admin may send. Server-owned fields (serviceDeskId, updatedAt, updatedBy) are ignored. */
export interface SettingsPayload {
  projectKey?: string;
  readyStatusId?: string;
  privacyMode?: boolean;
  timeZone?: string;
  placeholderPatterns?: string[];
}

export interface DefinitionResponse {
  definition: DefinitionOfReady | null;
  fields: FieldOption[];
}

export interface PresetSummary {
  id: PresetId;
  name: string;
  checks: CheckConfig[];
  /** Every `$` placeholder the preset uses, and which of those must be mapped. */
  placeholders: { name: string; required: boolean }[];
}

export interface ApplyPresetPayload {
  presetId: string;
  requestTypeId: string;
  fieldMap: Record<string, string>;
}

/** `getInsights` (US7, stretch): counts for the last 30 days, never by person (FR-071). */
export interface InsightsResponse {
  days: number;
  /** YYYY-MM-DD, in the configured time zone. */
  from: string;
  to: string;
  /** `flagged` = runs that needed attention. Most runs first. */
  /**
   * `firstChecks`: requests whose first saved check fell in the window; `readyFirstTime`: how
   * many of those were Ready at that first check.
   */
  byRequestType: {
    id: string;
    name: string;
    runs: number;
    flagged: number;
    firstChecks: number;
    readyFirstTime: number;
    /** FR-090: first checks that needed attention (`firstChecks - readyFirstTime`). */
    caughtFirstTime: number;
  }[];
  /**
   * The page's headline (FR-090): across all request types, requests whose first check fell in
   * the window, and how many of them needed attention at that check. This site's figure only.
   */
  caughtAtFirstCheck: { caught: number; firstChecks: number };
  /** `flags` = runs in which the check flagged, overridden or not. Most flags first. */
  byCheck: {
    requestTypeId: string;
    requestTypeName: string;
    checkId: string;
    title: string;
    runs: number;
    flags: number;
  }[];
}
