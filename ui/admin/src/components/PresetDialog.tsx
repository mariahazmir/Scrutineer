import { useEffect, useState } from 'react';
import Button from '@atlaskit/button/new';
import Heading from '@atlaskit/heading';
import { Box, Inline, Stack, Text, xcss } from '@atlaskit/primitives';
import SectionMessage from '@atlaskit/section-message';
import Spinner from '@atlaskit/spinner';
import { call, detailMap, errorOf } from '../api';
import type {
  DefinitionOfReady,
  DefinitionResponse,
  FieldOption,
  PresetSummary,
  RequestTypeRow,
} from '../types';
import { typeLabel } from './checkTypes';
import { Choice, FieldPicker } from './fields';

interface Props {
  presets: PresetSummary[];
  requestTypes: RequestTypeRow[];
  initialRequestTypeId: string;
  onClose: () => void;
  onApplied: (row: RequestTypeRow) => Promise<void>;
}

const PLACEHOLDER_LABELS: Record<string, { label: string; help: string; types?: string[] }> = {
  $contractValue: {
    label: 'Contract value field',
    help: 'The number field holding the total value. Used for the approval threshold.',
    types: ['number'],
  },
  $counterparty: {
    label: 'Counterparty field',
    help: 'The field holding the other party’s name.',
  },
  $reviewer: {
    label: 'Legal reviewer field',
    help: 'Optional. A user field for the reviewer; the assignee always counts.',
    types: ['user'],
  },
};

const sectionStyles = xcss({
  padding: 'space.200',
  borderRadius: 'radius.medium',
  borderWidth: 'border.width',
  borderStyle: 'solid',
  borderColor: 'color.border.selected',
});

/**
 * Apply a preset (T063): choose a preset, then a request type, then map the preset's `$`
 * placeholders to this site's fields. Shown inline rather than as a modal, like the rest of
 * Scrutineer's forms. Applying replaces any existing definition with a new version.
 */
export function PresetDialog({
  presets,
  requestTypes,
  initialRequestTypeId,
  onClose,
  onApplied,
}: Props) {
  const [presetId, setPresetId] = useState<string | undefined>(undefined);
  const [requestTypeId, setRequestTypeId] = useState<string | undefined>(initialRequestTypeId);
  const [fieldMap, setFieldMap] = useState<Record<string, string>>({});
  const [fields, setFields] = useState<FieldOption[] | null>(null);
  const [errors, setErrors] = useState<Map<string, string>>(new Map());
  const [message, setMessage] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);

  const preset = presets.find((p) => p.id === presetId);
  const row = requestTypes.find((r) => r.id === requestTypeId);

  // The field list comes with getDefinition; any request type of the site returns the same list.
  useEffect(() => {
    if (fields || !initialRequestTypeId) return;
    call<DefinitionResponse>('getDefinition', { requestTypeId: initialRequestTypeId })
      .then((res) => setFields(res.fields))
      .catch((e) => setMessage(errorOf(e).message));
  }, [fields, initialRequestTypeId]);

  const apply = async () => {
    if (!preset || !row) return;
    setApplying(true);
    setMessage(null);
    try {
      await call<{ definition: DefinitionOfReady }>('applyPreset', {
        presetId: preset.id,
        requestTypeId: row.id,
        fieldMap,
      });
      await onApplied(row);
    } catch (e) {
      const error = errorOf(e);
      setErrors(detailMap(error.details));
      // Field-mapping problems are shown next to each picker; keep the summary plain.
      setMessage(
        error.details.some((d) => d.field.startsWith('fieldMap.'))
          ? 'Choose a field for each required item before applying the preset.'
          : error.message,
      );
      setApplying(false);
    }
  };

  return (
    <Box xcss={sectionStyles} as="section" aria-label="Use a preset">
      <Stack space="space.200">
        <Inline spread="space-between" alignBlock="center">
          <Heading size="medium" as="h2">
            Use a preset
          </Heading>
          <Button appearance="subtle" onClick={onClose}>
            Cancel
          </Button>
        </Inline>

        <Choice
          label="1. Preset"
          required
          value={presetId}
          options={presets.map((p) => ({ label: p.name, value: p.id }))}
          onChange={(v) => {
            setPresetId(v);
            setErrors(new Map());
            setMessage(null);
          }}
          error={errors.get('|presetId')}
        />
        {preset && (
          <Stack space="space.025" role="list">
            {preset.checks.map((c) => (
              <Box role="listitem" key={c.id}>
                <Text size="small" color="color.text.subtle">
                  • {c.title} ({typeLabel(c.type)})
                </Text>
              </Box>
            ))}
          </Stack>
        )}

        <Choice
          label="2. Request type"
          required
          value={requestTypeId}
          options={requestTypes.map((r) => ({ label: r.name, value: r.id }))}
          onChange={setRequestTypeId}
          error={errors.get('|requestTypeId')}
        />
        {row?.definition && (
          <SectionMessage appearance="warning" title="This replaces the current definition">
            <Text as="p">
              {row.name} already has version {row.definition.version} with{' '}
              {row.definition.checkCount} checks. Applying the preset saves it as version{' '}
              {row.definition.version + 1}.
            </Text>
          </SectionMessage>
        )}

        {preset && preset.placeholders.length > 0 && (
          <Stack space="space.150">
            <Text weight="semibold">3. Match the preset’s fields to yours</Text>
            {fields === null ? (
              <Spinner size="small" label="Loading fields" />
            ) : (
              preset.placeholders.map(({ name, required }) => {
                const info = PLACEHOLDER_LABELS[name] ?? { label: name, help: '' };
                return (
                  <FieldPicker
                    key={name}
                    label={info.label}
                    required={required}
                    value={fieldMap[name]}
                    fields={
                      info.types ? fields.filter((f) => info.types?.includes(f.type)) : fields
                    }
                    onChange={(f) => {
                      setFieldMap((m) => {
                        const next = { ...m };
                        if (f) next[name] = f.id;
                        else delete next[name];
                        return next;
                      });
                      setErrors((e) => {
                        const next = new Map(e);
                        next.delete(`|fieldMap.${name}`);
                        return next;
                      });
                      setMessage(null);
                    }}
                    error={
                      errors.has(`|fieldMap.${name}`)
                        ? `Choose your ${info.label.toLowerCase()}.`
                        : undefined
                    }
                    help={info.help}
                  />
                );
              })
            )}
          </Stack>
        )}

        {message && (
          <Text role="alert" color="color.text.danger">
            {message}
          </Text>
        )}
        <Inline space="space.100">
          <Button
            appearance="primary"
            isDisabled={!preset || !row}
            isLoading={applying}
            onClick={() => void apply()}
          >
            Apply preset
          </Button>
        </Inline>
      </Stack>
    </Box>
  );
}
