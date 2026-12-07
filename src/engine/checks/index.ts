import type { CheckRegistry } from '../types';

/**
 * The check registry: one implementation per CheckType, each in its own file in this folder.
 * Checks are registered story by story (tasks.md): C-1..C-5 in Phase 3 (T034), document
 * checks in Phase 7. A type with no entry here evaluates to N/A ("not available yet").
 */
export const checkRegistry: CheckRegistry = {};
