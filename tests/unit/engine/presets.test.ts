import { describe, expect, it } from 'vitest';
import {
  FIELD_PLACEHOLDERS,
  PRESETS,
  applyPreset,
  getPreset,
  resolvePresetFields,
} from '../../../src/engine/presets';
import { validateDefinition } from '../../../src/engine/validate';
import { evaluate } from '../../../src/engine/evaluate';
import { CHECK_TYPES, DEFAULT_PLACEHOLDER_PATTERNS, OWED_BY } from '../../../src/engine/types';
import { fieldMap, golden, presetDefinition } from './fixtures';

describe('presets', () => {
  it('has the four presets from FR-054', () => {
    expect(PRESETS.map((p) => p.id)).toEqual(['nda', 'vendor', 'employment', 'policy']);
  });

  describe.each(PRESETS.map((p) => [p.id, p] as const))('%s', (_id, preset) => {
    it('sets id, title, owedBy and fixHint on every check (data-model.md CheckConfig)', () => {
      for (const check of preset.checks) {
        expect(check.id).toMatch(/^[a-z0-9][a-z0-9-]*$/);
        expect(CHECK_TYPES).toContain(check.type);
        expect(check.title.trim()).not.toBe('');
        expect(check.title.length).toBeLessThanOrEqual(80);
        expect(OWED_BY).toContain(check.owedBy);
        expect(check.fixHint.trim()).not.toBe('');
        expect(check.fixHint.length).toBeLessThanOrEqual(160);
        expect(check.enabled).toBe(true);
      }
    });

    it('has unique check IDs', () => {
      const ids = preset.checks.map((c) => c.id);
      expect(new Set(ids).size).toBe(ids.length);
    });

    it('only uses the known field placeholders', () => {
      const text = JSON.stringify(preset.checks);
      const used = text.match(/\$[A-Za-z]+/g) ?? [];
      for (const placeholder of used) expect(FIELD_PLACEHOLDERS).toContain(placeholder);
    });
  });

  it('vendor has the check IDs the golden results refer to', () => {
    const ids = getPreset('vendor')?.checks.map((c) => c.id);
    expect(ids).toEqual(
      expect.arrayContaining(['signed-quote', 'finance-approval', 'placeholders']),
    );
  });

  it('vendor needs finance approval above $50,000 (quickstart V7 changes it to 150,000)', () => {
    const finance = getPreset('vendor')?.checks.find((c) => c.id === 'finance-approval');
    expect(finance).toMatchObject({
      type: 'approvalRecorded',
      owedBy: 'Approver',
      params: { condition: 'valueAbove', threshold: 50000, valueFieldId: '$contractValue' },
    });
  });

  it('employment has the check IDs the golden results refer to', () => {
    const ids = getPreset('employment')?.checks.map((c) => c.id);
    expect(ids).toEqual(expect.arrayContaining(['deadline', 'reviewer']));
  });
});

describe('resolvePresetFields', () => {
  it('replaces every placeholder with the mapped field ID', () => {
    const { checks, missing } = resolvePresetFields(getPreset('vendor')!, fieldMap);
    expect(missing).toEqual([]);
    expect(JSON.stringify(checks)).not.toMatch(/\$[A-Za-z]/);
    expect(checks.find((c) => c.id === 'finance-approval')?.params).toMatchObject({
      valueFieldId: 'customfield_10100',
    });
  });

  it('reports unmapped required placeholders', () => {
    const { missing } = resolvePresetFields(getPreset('vendor')!, { $reviewer: 'customfield_1' });
    expect(missing.sort()).toEqual(['$contractValue', '$counterparty']);
  });

  it('drops an unmapped $reviewer, because the assignee also counts', () => {
    const { checks, missing } = resolvePresetFields(getPreset('nda')!, {
      $counterparty: 'customfield_10101',
    });
    expect(missing).toEqual([]);
    expect(checks.find((c) => c.id === 'reviewer')?.params).toEqual({});
  });

  it('does not change the preset itself', () => {
    const before = JSON.stringify(PRESETS);
    resolvePresetFields(getPreset('vendor')!, fieldMap);
    expect(JSON.stringify(PRESETS)).toBe(before);
  });
});

describe('golden fixtures', () => {
  const cases = [
    ['legal12', 'vendor', golden.legal12()],
    ['legal13', 'nda', golden.legal13()],
    ['legal14', 'employment', golden.legal14()],
  ] as const;

  it.each(cases)('%s has every field its %s definition reads', (_name, presetId, snapshot) => {
    const definition = presetDefinition(presetId, snapshot.requestTypeId ?? '');
    for (const check of definition.checks) {
      const params = check.params as Record<string, unknown>;
      for (const key of ['fieldId', 'valueFieldId', 'reviewerFieldId'] as const) {
        const fieldId = params[key];
        if (typeof fieldId === 'string') expect(Object.keys(snapshot.fields)).toContain(fieldId);
      }
    }
  });

  it.each(cases)('%s is a request snapshot with a fixed "today"', (_name, _preset, snapshot) => {
    expect(snapshot.requestTypeId).not.toBeNull();
    expect(snapshot.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(snapshot.issueId).toMatch(/^\d+$/);
  });

  it.each(cases)(
    '%s runs end to end through evaluate with the real registry',
    (_name, presetId, snapshot) => {
      const definition = presetDefinition(presetId, snapshot.requestTypeId ?? '');
      const result = evaluate({
        snapshot,
        definition,
        settings: { privacyMode: false, placeholderPatterns: [...DEFAULT_PLACEHOLDER_PATTERNS] },
        overrides: [],
      });
      expect(result.outcomes.map((o) => o.checkId)).toEqual(definition.checks.map((c) => c.id));
      for (const outcome of result.outcomes) expect(outcome.reason.trim()).not.toBe('');
      expect(['ready', 'attention']).toContain(result.overall);
    },
  );

  it('legal-12 matches its contracts/engine.md description', () => {
    const s = golden.legal12();
    expect(s.fields.customfield_10100).toBe(120000);
    expect(s.attachments.some((a) => /quote/i.test(a.filename))).toBe(false);
    expect(s.approvals).toEqual([]);
    expect(s.documents?.[0]?.paragraphs[13]).toContain('[VENDOR]');
  });

  it('legal-14 is due yesterday with no assignee or reviewer', () => {
    const s = golden.legal14();
    expect(String(s.fields.duedate) < s.today).toBe(true);
    expect(s.assigneeAccountId).toBeNull();
    expect(s.fields.customfield_10102).toBeNull();
  });
});

describe('applyPreset', () => {
  const base = {
    requestTypeId: '126',
    name: 'Request a contract review',
    at: '2026-12-13T00:00:00.000Z',
    by: 'admin-1',
  };

  it('substitutes mapped fields and starts at version 1', () => {
    const { definition, details } = applyPreset({ ...base, presetId: 'vendor', fieldMap });
    expect(details).toEqual([]);
    expect(definition).toMatchObject({
      requestTypeId: '126',
      name: 'Request a contract review',
      version: 1,
      presetId: 'vendor',
      updatedBy: 'admin-1',
    });
    expect(JSON.stringify(definition?.checks.map((c) => c.params))).not.toMatch(/"\$[A-Za-z]/);
    expect(validateDefinition(definition)).toEqual([]);
  });

  it('reports each unmapped placeholder as a validation error', () => {
    const { definition, details } = applyPreset({
      ...base,
      presetId: 'vendor',
      fieldMap: { $reviewer: 'customfield_10102' },
    });
    expect(definition).toBeNull();
    expect(details.map((d) => d.field).sort()).toEqual([
      'fieldMap.$contractValue',
      'fieldMap.$counterparty',
    ]);
  });

  it('lets $reviewer stay unmapped', () => {
    const { details } = applyPreset({
      ...base,
      presetId: 'nda',
      fieldMap: { $counterparty: 'customfield_10101' },
    });
    expect(details).toEqual([]);
  });

  it('refuses an unknown preset', () => {
    expect(applyPreset({ ...base, presetId: 'lease', fieldMap }).details).toEqual([
      { field: 'presetId', message: 'Choose a preset.' },
    ]);
  });
});
