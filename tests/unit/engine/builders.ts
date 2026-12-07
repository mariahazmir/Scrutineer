import type {
  CheckConfig,
  DefinitionOfReady,
  EvaluateInput,
  IssueSnapshot,
} from '../../../src/engine/types';
import { DEFAULT_PLACEHOLDER_PATTERNS } from '../../../src/engine/types';

/** A request snapshot with nothing filled in. Override what a test needs. */
export function makeSnapshot(overrides: Partial<IssueSnapshot> = {}): IssueSnapshot {
  return {
    issueId: '10001',
    issueKey: 'CLSD-1',
    projectKey: 'CLSD',
    requestTypeId: '25',
    statusId: '10000',
    assigneeAccountId: null,
    fields: {},
    attachments: [],
    approvals: [],
    linkedPages: [],
    documents: [],
    skippedDocuments: [],
    today: '2026-12-08',
    dataRead: ['fields', 'attachmentMeta'],
    ...overrides,
  };
}

export function makeDefinition(
  checks: CheckConfig[],
  overrides: Partial<DefinitionOfReady> = {},
): DefinitionOfReady {
  return {
    requestTypeId: '25',
    name: 'Test definition',
    version: 3,
    checks,
    updatedAt: '2026-12-08T09:00:00+08:00',
    updatedBy: 'admin-account',
    ...overrides,
  };
}

/** A requiredField check; the stub registries in the tests decide its outcome. */
export function fieldCheck(id: string, overrides: Partial<CheckConfig> = {}): CheckConfig {
  return {
    id,
    type: 'requiredField',
    title: `Check ${id}`,
    owedBy: 'Requester',
    fixHint: `Fix ${id}`,
    enabled: true,
    params: { fieldId: `customfield_${id}`, fieldName: id },
    ...overrides,
  } as CheckConfig;
}

export function makeInput(overrides: Partial<EvaluateInput> = {}): EvaluateInput {
  return {
    snapshot: makeSnapshot(),
    definition: makeDefinition([]),
    settings: { privacyMode: false, placeholderPatterns: [...DEFAULT_PLACEHOLDER_PATTERNS] },
    overrides: [],
    ...overrides,
  };
}
