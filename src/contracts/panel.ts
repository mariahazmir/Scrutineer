/**
 * Panel resolver payloads (contracts/resolvers.md). Pure types, shared by the resolver and
 * the panel UI (ui/panel imports this file with `import type`).
 */
import type { DefinitionOfReady, ReadinessResult } from '../engine/types';

export interface PanelState {
  result: ReadinessResult | null;
  definition: DefinitionOfReady | null;
  definitionChanged: boolean;
  privacyMode: boolean;
  /** Overrides arrive in US2 (T050). */
  canOverride: boolean;
  configured: boolean;
  /** False when the issue is not a service request. */
  isRequest: boolean;
}

export interface RunCheckResponse {
  result: ReadinessResult;
}

export interface HistoryResponse {
  history: ReadinessResult[];
}
