import { describe, expect, it, vi } from 'vitest';

vi.mock('@forge/kvs', () => ({ kvs: {} }));

import { DEV_SITE, seedDefinitions } from '../../../src/dev/seed';

describe('dev seed (T038, temporary)', () => {
  const definitions = seedDefinitions('2026-12-08T00:00:00.000Z');

  it('creates one definition per mapped request type', () => {
    expect(definitions.map((d) => [d.requestTypeId, d.presetId])).toEqual(
      DEV_SITE.requestTypes.map((r) => [r.requestTypeId, r.presetId]),
    );
  });

  it('leaves no field placeholders behind', () => {
    expect(JSON.stringify(definitions)).not.toMatch(/"\$[A-Za-z]+"/);
  });

  it('reads finance approval from the dev-site select field', () => {
    const vendor = definitions.find((d) => d.presetId === 'vendor');
    const finance = vendor?.checks.find((c) => c.id === 'finance-approval');
    expect(finance?.params).toMatchObject({
      source: 'field',
      fieldId: DEV_SITE.financeApprovalFieldId,
      approvedValues: ['Approved'],
      valueFieldId: DEV_SITE.fieldMap.$contractValue,
      threshold: 50000,
    });
  });
});
