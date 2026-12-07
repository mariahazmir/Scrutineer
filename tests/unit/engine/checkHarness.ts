import { DEFAULT_PLACEHOLDER_PATTERNS } from '../../../src/engine/types';
import type {
  CheckConfigOf,
  CheckContext,
  CheckParamsByType,
  CheckType,
  IssueSnapshot,
} from '../../../src/engine/types';
import { makeSnapshot } from './builders';

/** A check config of type T with the given params and neutral text. */
export function config<T extends CheckType>(
  type: T,
  params: CheckParamsByType[T],
  id = 'check',
): CheckConfigOf<T> {
  return {
    id,
    type,
    title: 'A check',
    owedBy: 'Requester',
    fixHint: 'Fix it.',
    enabled: true,
    params,
  };
}

export function ctx(snapshot: Partial<IssueSnapshot> = {}, privacyMode = false): CheckContext {
  return {
    snapshot: makeSnapshot(snapshot),
    settings: { privacyMode, placeholderPatterns: [...DEFAULT_PLACEHOLDER_PATTERNS] },
  };
}

export function attachment(
  filename: string,
  created = '2026-12-08T10:00:00.000+0800',
  id = filename,
) {
  return { id, filename, mimeType: 'application/octet-stream', size: 1000, created };
}
