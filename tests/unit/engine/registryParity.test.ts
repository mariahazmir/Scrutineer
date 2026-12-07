/** The admin page offers exactly the checks the engine can run (no stale "coming soon"). */
import { describe, expect, it } from 'vitest';
import { AVAILABLE_TYPES } from '../../../ui/admin/src/components/checkTypes';
import { checkRegistry } from '../../../src/engine/checks';

describe('admin check types', () => {
  it('match the engine check registry', () => {
    expect([...AVAILABLE_TYPES].sort()).toEqual(Object.keys(checkRegistry).sort());
  });
});
