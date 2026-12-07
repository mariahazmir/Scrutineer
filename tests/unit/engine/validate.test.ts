/** data-model.md "Validation rules on save" (FR-056), T054. */
import { describe, expect, it } from 'vitest';
import { PRESETS, resolvePresetFields } from '../../../src/engine/presets';
import type { CheckConfig, DefinitionOfReady } from '../../../src/engine/types';
import { DEFAULT_PLACEHOLDER_PATTERNS } from '../../../src/engine/types';
import {
  FIX_HINT_MAX,
  PATTERN_MAX,
  TITLE_MAX,
  validateDefinition,
  validateSettings,
} from '../../../src/engine/validate';
import { fieldMap } from './fixtures';

function def(checks: unknown[], extra: Partial<DefinitionOfReady> = {}): DefinitionOfReady {
  return {
    requestTypeId: '25',
    name: 'Vendor contract',
    version: 1,
    checks: checks as CheckConfig[],
    updatedAt: '2026-12-13T00:00:00.000Z',
    updatedBy: 'admin',
    ...extra,
  };
}

const field: CheckConfig = {
  id: 'counterparty',
  type: 'requiredField',
  title: 'Counterparty filled in',
  owedBy: 'Requester',
  fixHint: 'Fill it in.',
  enabled: true,
  params: { fieldId: 'customfield_1', fieldName: 'Counterparty' },
};

const fields = (checks: unknown[]) => validateDefinition(def(checks)).map((d) => d.field);

describe('validateDefinition', () => {
  it('accepts every preset once its fields are mapped', () => {
    for (const preset of PRESETS) {
      const { checks } = resolvePresetFields(preset, fieldMap);
      expect(validateDefinition(def(checks)), preset.id).toEqual([]);
    }
  });

  it('requires a numeric request type and a name', () => {
    expect(validateDefinition(def([], { requestTypeId: 'abc', name: ' ' }))).toEqual([
      { field: 'requestTypeId', message: 'Choose a request type.' },
      { field: 'name', message: 'Give the definition a name.' },
    ]);
  });

  it('checks title, fixHint and owedBy, with their length limits', () => {
    const details = validateDefinition(
      def([{ ...field, title: '', fixHint: 'x'.repeat(FIX_HINT_MAX + 1), owedBy: 'Nobody' }]),
    );
    expect(details.map((d) => [d.checkId, d.field])).toEqual([
      ['counterparty', 'title'],
      ['counterparty', 'fixHint'],
      ['counterparty', 'owedBy'],
    ]);
    expect(fields([{ ...field, title: 'x'.repeat(TITLE_MAX + 1) }])).toEqual(['title']);
    expect(fields([{ ...field, title: 'x'.repeat(TITLE_MAX) }])).toEqual([]);
  });

  it('does not need owedBy or fixHint on a routing hint', () => {
    const hint = {
      id: 'route',
      type: 'routingHint',
      title: 'Routing',
      enabled: true,
      params: { highRisk: true, suggestion: 'Send to senior counsel.' },
    };
    expect(fields([hint])).toEqual([]);
  });

  it('refuses duplicate and badly formed check IDs', () => {
    expect(fields([field, { ...field }])).toEqual(['id']);
    expect(fields([{ ...field, id: 'Signed Quote' }])).toEqual(['id']);
  });

  it('refuses unknown types and a missing enabled flag', () => {
    expect(fields([{ ...field, type: 'magic' }])).toEqual(['type']);
    expect(fields([{ ...field, enabled: undefined }])).toEqual(['enabled']);
  });

  it.each([
    [
      'requiredAttachment with no keyword',
      { type: 'requiredAttachment', params: { keywords: [] } },
      ['params.keywords'],
    ],
    [
      'requiredAttachment with a blank keyword',
      { type: 'requiredAttachment', params: { keywords: [' '] } },
      ['params.keywords'],
    ],
    ['requiredField with no field', { params: { fieldName: 'X' } }, ['params.fieldId']],
    [
      'requiredField with an unmapped placeholder',
      { params: { fieldId: '$counterparty', fieldName: 'X' } },
      ['params.fieldId'],
    ],
    [
      'approval from a field with no field',
      { type: 'approvalRecorded', params: { source: 'field', condition: 'always' } },
      ['params.fieldId'],
    ],
    [
      'approval above a value with no threshold',
      {
        type: 'approvalRecorded',
        params: { source: 'jsm', condition: 'valueAbove', valueFieldId: 'customfield_2' },
      },
      ['params.threshold'],
    ],
    [
      'approval with a negative threshold',
      {
        type: 'approvalRecorded',
        params: {
          source: 'jsm',
          condition: 'valueAbove',
          valueFieldId: 'customfield_2',
          threshold: -1,
        },
      },
      ['params.threshold'],
    ],
    [
      'approval with an infinite threshold',
      {
        type: 'approvalRecorded',
        params: {
          source: 'jsm',
          condition: 'valueAbove',
          valueFieldId: 'customfield_2',
          threshold: Infinity,
        },
      },
      ['params.threshold'],
    ],
    [
      'approval with an unknown source',
      { type: 'approvalRecorded', params: { source: 'email', condition: 'always' } },
      ['params.source'],
    ],
    [
      'latestVersion with no final keyword',
      { type: 'latestVersion', params: {} },
      ['params.finalKeyword'],
    ],
    ['linkedPage with no minimum', { type: 'linkedPage', params: {} }, ['params.minContentChars']],
    [
      'signatureBlock with no markers',
      { type: 'signatureBlock', params: { markers: [] } },
      ['params.markers'],
    ],
    ['partyNameMatch with no field', { type: 'partyNameMatch', params: {} }, ['params.fieldId']],
    [
      'placeholderScan with a broken regex',
      { type: 'placeholderScan', params: { extraPatterns: ['[unclosed'] } },
      ['params.extraPatterns'],
    ],
    [
      'placeholderScan with a regex that is too long',
      { type: 'placeholderScan', params: { extraPatterns: ['a'.repeat(PATTERN_MAX + 1)] } },
      ['params.extraPatterns'],
    ],
  ])('refuses %s', (_label, change, expected) => {
    expect(fields([{ ...field, ...change }])).toEqual(expected);
  });

  it('accepts the optional params left out', () => {
    expect(fields([{ ...field, id: 'deadline', type: 'deadline', params: {} }])).toEqual([]);
    expect(fields([{ ...field, id: 'rev', type: 'reviewerAssigned', params: {} }])).toEqual([]);
  });
});

describe('validateSettings', () => {
  it('accepts the defaults', () => {
    expect(
      validateSettings({
        projectKey: 'CLSD',
        readyStatusId: '10044',
        privacyMode: false,
        timeZone: 'Asia/Shanghai',
        placeholderPatterns: [...DEFAULT_PLACEHOLDER_PATTERNS],
      }),
    ).toEqual([]);
  });

  it('requires a project', () => {
    expect(validateSettings({}).map((d) => d.field)).toEqual(['projectKey']);
  });

  it('checks each placeholder pattern compiles and is not too long', () => {
    const details = validateSettings({
      projectKey: 'CLSD',
      placeholderPatterns: ['ok', '(', 'a'.repeat(PATTERN_MAX + 1)],
    });
    expect(details.map((d) => d.field)).toEqual(['placeholderPatterns.1', 'placeholderPatterns.2']);
  });

  it('refuses a non-boolean privacy mode', () => {
    expect(
      validateSettings({ projectKey: 'CLSD', privacyMode: 'yes' }).map((d) => d.field),
    ).toEqual(['privacyMode']);
  });
});
