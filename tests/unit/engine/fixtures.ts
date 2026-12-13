import fieldMapJson from '../../fixtures/field-map.json';
import legal12 from '../../fixtures/legal-12.json';
import legal13 from '../../fixtures/legal-13.json';
import legal14 from '../../fixtures/legal-14.json';
import { getPreset, resolvePresetFields, type FieldPlaceholder } from '../../../src/engine/presets';
import type { DefinitionOfReady, IssueSnapshot, PresetId } from '../../../src/engine/types';

/** Golden IssueSnapshots from contracts/engine.md "Golden fixtures". Fresh copies each call. */
export const golden = {
  legal12: () => structuredClone(legal12) as IssueSnapshot,
  legal13: () => structuredClone(legal13) as IssueSnapshot,
  legal14: () => structuredClone(legal14) as IssueSnapshot,
};

export const fieldMap = fieldMapJson as Record<FieldPlaceholder, string>;

/** The fixture site's NDA request type: LEGAL-13's. */
export const requestTypeMap = { $ndaRequestType: '26' } as const;

/** A stored definition built from a preset, with the fixture field map applied. */
export function presetDefinition(presetId: PresetId, requestTypeId: string): DefinitionOfReady {
  const preset = getPreset(presetId);
  if (!preset) throw new Error(`Unknown preset ${presetId}`);
  const { checks, missing } = resolvePresetFields(preset, fieldMap, requestTypeMap);
  if (missing.length > 0) throw new Error(`Unmapped placeholders: ${missing.join(', ')}`);
  return {
    requestTypeId,
    name: preset.name,
    version: 1,
    checks,
    presetId,
    updatedAt: '2026-12-08T09:00:00+08:00',
    updatedBy: 'admin',
  };
}
