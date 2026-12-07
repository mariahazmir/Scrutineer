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
