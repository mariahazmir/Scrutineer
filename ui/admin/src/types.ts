// Shared with the backend so the admin page and the resolvers can never drift apart.
// Type-only imports: nothing from src/ is bundled into the UI, except the dependency-free
// src/contracts/disclaimer.ts.
export type {
  CheckConfig,
  CheckParamsByType,
  CheckType,
  DefinitionOfReady,
  OwedBy,
  PresetId,
  Settings,
} from '../../../src/engine/types';
export type {
  AdminState,
  DefinitionResponse,
  FieldOption,
  InsightsResponse,
  PresetSummary,
  ProjectOption,
  RequestTypeRow,
  SettingsPayload,
  StatusOption,
} from '../../../src/contracts/admin';
export type { ValidationDetail } from '../../../src/errors';
