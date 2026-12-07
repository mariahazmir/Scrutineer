// Shared with the backend so the panel and the resolvers can never drift apart.
// Type-only imports: nothing from src/ is bundled into the UI.
export type {
  CheckConfig,
  CheckOutcome,
  DefinitionOfReady,
  Outcome,
  OwedBy,
  ReadinessResult,
  Trigger,
} from '../../../src/engine/types';
export type { HistoryResponse, PanelState, RunCheckResponse } from '../../../src/contracts/panel';
