import { useMemo, useState } from 'react';
import Button from '@atlaskit/button/new';
import Heading from '@atlaskit/heading';
import { Box, Inline, Stack, Text, xcss } from '@atlaskit/primitives';
import SectionMessage from '@atlaskit/section-message';
import Toggle from '@atlaskit/toggle';
import { call, detailMap, errorOf } from '../api';
import type { AdminState, Settings, SettingsPayload } from '../types';
import { Choice, ListInput, LabeledField } from './fields';

interface Props {
  state: AdminState;
  onSaved: () => Promise<void>;
}

const DEFAULT_PATTERNS = ['\\[[A-Z][A-Z0-9 _-]{1,40}\\]', 'XX/XX/XXXX', '\\bTBC\\b'];

function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

function timeZones(current: string): string[] {
  let zones: string[] = [];
  try {
    zones =
      (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.(
        'timeZone',
      ) ?? [];
  } catch {
    zones = [];
  }
  if (!zones.includes('UTC')) zones = ['UTC', ...zones];
  if (current && !zones.includes(current)) zones = [current, ...zones];
  return zones;
}

function initialForm(settings: Settings | null): Required<SettingsPayload> {
  return {
    projectKey: settings?.projectKey ?? '',
    readyStatusId: settings?.readyStatusId ?? '',
    privacyMode: settings?.privacyMode ?? false,
    timeZone: settings?.timeZone ?? browserTimeZone(),
    placeholderPatterns: settings?.placeholderPatterns ?? DEFAULT_PATTERNS,
  };
}

const sectionStyles = xcss({
  padding: 'space.200',
  borderRadius: 'radius.medium',
  borderWidth: 'border.width',
  borderStyle: 'solid',
  borderColor: 'color.border',
});

/**
 * Settings (T060): the legal service project (required before any check runs), the status that
 * triggers automatic checks (limited to that project's workflow), the time zone for deadline
 * checks (defaults to the browser's), privacy mode and the placeholder patterns.
 */
export function SettingsSection({ state, onSaved }: Props) {
  const [form, setForm] = useState(() => initialForm(state.settings));
  const [errors, setErrors] = useState<Map<string, string>>(new Map());
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const saved = state.settings;
  const projectChanged = !!saved && form.projectKey !== saved.projectKey;
  const zones = useMemo(() => timeZones(form.timeZone), [form.timeZone]);
  const set = <K extends keyof SettingsPayload>(key: K, value: Required<SettingsPayload>[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setMessage(null);
  };

  const save = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const payload: SettingsPayload = { ...form };
      // A status belongs to one project's workflow: send none when the project changes.
      if (projectChanged || !saved) delete payload.readyStatusId;
      if (!saved && form.readyStatusId === '') delete payload.readyStatusId;
      await call('saveSettings', payload as never);
      setErrors(new Map());
      if (projectChanged) setForm((f) => ({ ...f, readyStatusId: '' }));
      setMessage({ kind: 'success', text: 'Settings saved.' });
      await onSaved();
    } catch (e) {
      const error = errorOf(e);
      setErrors(detailMap(error.details));
      setMessage({ kind: 'error', text: error.message });
    } finally {
      setSaving(false);
    }
  };

  const err = (field: string) => errors.get(`|${field}`);
  const patternError = [...errors.entries()]
    .filter(([k]) => k.startsWith('|placeholderPatterns'))
    .map(([k, v]) => `Line ${Number(k.split('.')[1] ?? 0) + 1}: ${v}`)
    .join(' ');

  return (
    <Box xcss={sectionStyles} as="section">
      <Stack space="space.200">
        <Heading size="medium" as="h2">
          Settings
        </Heading>
        {!saved && (
          <SectionMessage appearance="information" title="Choose your legal service project">
            <Text as="p">Checks do not run until a project is saved.</Text>
          </SectionMessage>
        )}
        <Choice
          label="Legal service project"
          required
          value={form.projectKey || undefined}
          options={state.projects.map((p) => ({ label: `${p.name} (${p.key})`, value: p.key }))}
          onChange={(v) => set('projectKey', v ?? '')}
          error={err('projectKey')}
          help={
            state.projects.length === 0
              ? 'No Jira Service Management projects found that you can see.'
              : undefined
          }
        />
        <Choice
          label="Status that starts an automatic check"
          value={form.readyStatusId || undefined}
          options={state.statuses.map((s) => ({ label: s.name, value: s.id }))}
          onChange={(v) => set('readyStatusId', v ?? '')}
          clearable
          disabled={!saved || projectChanged}
          error={err('readyStatusId')}
          help={
            !saved || projectChanged
              ? 'Save the project first, then choose one of its statuses.'
              : 'When a request moves to this status, Scrutineer checks it automatically. Leave empty to only check on demand.'
          }
        />
        <Choice
          label="Time zone for deadlines"
          value={form.timeZone}
          options={zones.map((z) => ({ label: z, value: z }))}
          onChange={(v) => set('timeZone', v ?? browserTimeZone())}
          error={err('timeZone')}
          help="Used to decide whether a due date has passed."
        />
        <LabeledField
          label="Privacy mode"
          help="When on, Scrutineer never opens attachments, so the placeholder and party-name checks show N/A. Linked Confluence pages are still measured for length; their text is never stored."
          error={err('privacyMode')}
        >
          {({ inputId, describedBy }) => (
            <Toggle
              id={inputId}
              isChecked={form.privacyMode}
              onChange={() => set('privacyMode', !form.privacyMode)}
              aria-describedby={describedBy}
            />
          )}
        </LabeledField>
        <ListInput
          label="Placeholder patterns"
          separator="line"
          value={form.placeholderPatterns}
          onChange={(v) => set('placeholderPatterns', v)}
          error={patternError || err('placeholderPatterns')}
          help="One regular expression per line. The placeholder check flags drafts that match any of them."
        />
        {message && (
          <Text
            role={message.kind === 'error' ? 'alert' : 'status'}
            color={message.kind === 'error' ? 'color.text.danger' : 'color.text.success'}
          >
            {message.text}
          </Text>
        )}
        <Inline space="space.100">
          <Button appearance="primary" onClick={() => void save()} isLoading={saving}>
            Save settings
          </Button>
          {saved && (
            <Button
              appearance="subtle"
              isDisabled={saving}
              onClick={() => {
                setForm(initialForm(saved));
                setErrors(new Map());
                setMessage(null);
              }}
            >
              Undo changes
            </Button>
          )}
        </Inline>
      </Stack>
    </Box>
  );
}
