import { useEffect, useMemo, useRef, useState } from 'react';
import Button, { IconButton } from '@atlaskit/button/new';
import { ErrorMessage } from '@atlaskit/form';
import Heading from '@atlaskit/heading';
import Lozenge from '@atlaskit/lozenge';
import { Box, Inline, Stack, Text, xcss } from '@atlaskit/primitives';
import SectionMessage from '@atlaskit/section-message';
import Spinner from '@atlaskit/spinner';
import Toggle from '@atlaskit/toggle';
import { call, detailMap, errorOf } from '../api';
import { ArrowDownIcon, ArrowUpIcon } from '../icons';
import type {
  CheckConfig,
  CheckType,
  DefinitionOfReady,
  DefinitionResponse,
  FieldOption,
  RequestTypeRow,
} from '../types';
import { CheckParams } from './CheckParams';
import { INFO_TYPES, newCheck, OWED_BY_OPTIONS, TYPE_HELP, TYPE_LABELS, typeLabel } from './checkTypes';
import { Choice, TextInput, SaveMessage } from './fields';

interface Props {
  row: RequestTypeRow;
  /** Every request type in the project, for "Earlier request required". */
  requestTypes?: RequestTypeRow[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}

const TITLE_MAX = 80;
const FIX_HINT_MAX = 160;
const ALL_TYPES = Object.keys(TYPE_LABELS) as CheckType[];

const sectionStyles = xcss({
  padding: 'space.200',
  borderRadius: 'radius.medium',
  borderWidth: 'border.width',
  borderStyle: 'solid',
  borderColor: 'color.border.selected',
});

const checkStyles = xcss({
  padding: 'space.150',
  borderRadius: 'radius.small',
  borderWidth: 'border.width',
  borderStyle: 'solid',
  borderColor: 'color.border',
});

const noShrinkStyles = xcss({ flexShrink: 0 });

const invalidCheckStyles = xcss({ borderColor: 'color.border.danger' });

function emptyDefinition(row: RequestTypeRow): DefinitionOfReady {
  return {
    requestTypeId: row.id,
    name: row.name,
    version: 0,
    checks: [],
    updatedAt: '',
    updatedBy: '',
  };
}

/**
 * Edits one request type's definition of ready (T062): add, edit, turn on or off, reorder and
 * remove checks, with a parameter form per check type. Problems from VALIDATION.details show
 * next to the field they belong to. Nothing is saved until "Save definition".
 */
export function DefinitionEditor({ row, requestTypes, onClose, onSaved }: Props) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saved, setSaved] = useState<DefinitionOfReady | null>(null);
  const [draft, setDraft] = useState<DefinitionOfReady>(() => emptyDefinition(row));
  const [fields, setFields] = useState<FieldOption[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [errors, setErrors] = useState<Map<string, string>>(new Map());
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [addType, setAddType] = useState<CheckType | undefined>(undefined);
  // Keyboard focus after a move or remove: rows are keyed by position, so the button that had
  // focus is re-created and focus would otherwise fall back to the page.
  const [focusTarget, setFocusTarget] = useState<string | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!focusTarget) return;
    const el = editorRef.current?.querySelector<HTMLElement>(`[data-testid="${focusTarget}"]`);
    (el ?? headingRef.current)?.focus();
    setFocusTarget(null);
  }, [focusTarget, draft]);
  // Opening the editor moves focus to its heading, so keyboard users land where it appeared.
  useEffect(() => {
    if (!loading && !loadError) headingRef.current?.focus();
  }, [loading, loadError]);

  useEffect(() => {
    let live = true;
    setLoading(true);
    call<DefinitionResponse>('getDefinition', { requestTypeId: row.id })
      .then((res) => {
        if (!live) return;
        setSaved(res.definition);
        setDraft(res.definition ? structuredClone(res.definition) : emptyDefinition(row));
        setFields(res.fields);
        setLoadError(null);
      })
      .catch((e) => live && setLoadError(errorOf(e).message))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [row]);

  const savedIds = useMemo(() => new Set(saved?.checks.map((c) => c.id) ?? []), [saved]);
  const dirty = useMemo(
    () =>
      JSON.stringify({ n: draft.name, c: draft.checks }) !==
      JSON.stringify({
        n: (saved ?? emptyDefinition(row)).name,
        c: (saved ?? emptyDefinition(row)).checks,
      }),
    [draft, saved, row],
  );

  const err = (checkId: string | null, field: string) => errors.get(`${checkId ?? ''}|${field}`);
  const checkHasError = (check: CheckConfig, index: number) =>
    [...errors.keys()].some((k) => k.startsWith(`${check.id}|`) || k.startsWith(`#${index + 1}|`));

  const updateCheck = (index: number, patch: Partial<CheckConfig>) => {
    setDraft((d) => ({
      ...d,
      checks: d.checks.map((c, i) => (i === index ? ({ ...c, ...patch } as CheckConfig) : c)),
    }));
    setMessage(null);
  };
  const move = (index: number, by: -1 | 1) => {
    setMessage(null);
    const to = index + by;
    const last = draft.checks.length - 1;
    // Stay on the same arrow, unless the check reached the end where that arrow is disabled.
    const atEnd = (by === -1 && to === 0) || (by === 1 && to === last);
    const dir = (by === -1) !== atEnd ? 'up' : 'down';
    setFocusTarget(`move-${dir}-${to}`);
    setDraft((d) => {
      const checks = [...d.checks];
      const [item] = checks.splice(index, 1);
      if (item) checks.splice(index + by, 0, item);
      return { ...d, checks };
    });
  };
  const remove = (index: number) => {
    setMessage(null);
    // The next row moves into this place; after the last row, go to the one before it.
    const remaining = draft.checks.length - 1;
    setFocusTarget(remaining === 0 ? 'none' : `remove-${Math.min(index, remaining - 1)}`);
    setDraft((d) => ({ ...d, checks: d.checks.filter((_, i) => i !== index) }));
  };
  const add = () => {
    if (!addType) return;
    const check = newCheck(addType, draft.checks);
    setDraft((d) => ({ ...d, checks: [...d.checks, check] }));
    setOpen(check.id);
    setAddType(undefined);
    setMessage(null);
  };

  const save = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await call<{ definition: DefinitionOfReady }>('saveDefinition', {
        definition: draft,
      } as never);
      setSaved(res.definition);
      setDraft(structuredClone(res.definition));
      setErrors(new Map());
      setMessage({ kind: 'success', text: `Saved as version ${res.definition.version}.` });
      await onSaved();
    } catch (e) {
      const error = errorOf(e);
      const map = detailMap(error.details);
      setErrors(map);
      setMessage({
        kind: 'error',
        text:
          error.details.length > 1
            ? `${error.details.length} problems need fixing before saving.`
            : error.message,
      });
      // Open the first check with a problem so its message is visible.
      const first = error.details.find((d) => d.checkId)?.checkId;
      if (first)
        setOpen(
          first.startsWith('#') ? (draft.checks[Number(first.slice(1)) - 1]?.id ?? null) : first,
        );
    } finally {
      setSaving(false);
    }
  };

  const destroy = async () => {
    setSaving(true);
    try {
      await call('deleteDefinition', { requestTypeId: row.id });
      await onSaved();
      onClose();
    } catch (e) {
      setMessage({ kind: 'error', text: errorOf(e).message });
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Box xcss={sectionStyles}>
        <Spinner label="Loading the definition" />
      </Box>
    );
  }
  if (loadError) {
    return (
      <Box xcss={sectionStyles}>
        <SectionMessage appearance="error" title="Could not load this definition">
          <Text as="p">{loadError}</Text>
        </SectionMessage>
      </Box>
    );
  }

  return (
    <Box xcss={sectionStyles} as="section" aria-label={`Definition of ready for ${row.name}`}>
      <Stack space="space.200" ref={editorRef}>
        <Inline spread="space-between" alignBlock="center">
          <Stack space="space.025">
            <div ref={headingRef} tabIndex={-1} style={{ outlineOffset: 2 }}>
              <Heading size="medium" as="h2">
                {row.name}
              </Heading>
            </div>
            <Text size="small" color="color.text.subtle">
              {saved ? `Version ${saved.version}` : 'Not saved yet'}
              {dirty ? ' · Unsaved changes' : ''}
            </Text>
          </Stack>
          <Button appearance="subtle" onClick={onClose}>
            Close
          </Button>
        </Inline>

        <TextInput
          label="Definition name"
          required
          value={draft.name}
          onChange={(name) => setDraft((d) => ({ ...d, name }))}
          error={err(null, 'name')}
        />
        {err(null, 'requestTypeId') && <ErrorMessage>{err(null, 'requestTypeId')}</ErrorMessage>}

        <Heading size="small" as="h3">
          Checks
        </Heading>
        {err(null, 'checks') && <ErrorMessage>{err(null, 'checks')}</ErrorMessage>}
        {draft.checks.length === 0 && (
          <Text as="p" color="color.text.subtle">
            No checks yet. Add one below, or close this and use a preset.
          </Text>
        )}

        <Stack space="space.100" role="list" aria-label="Checks, in the order they are reported">
          {draft.checks.map((check, index) => {
            const isOpen = open === check.id;
            const isNew = !savedIds.has(check.id);
            const invalid = checkHasError(check, index);
            const e = (field: string) => err(check.id, field) ?? err(`#${index + 1}`, field);
            return (
              <Box
                role="listitem"
                key={`${index}-${check.type}`}
                xcss={[checkStyles, invalid ? invalidCheckStyles : undefined]}
              >
                <Stack space="space.150">
                  <Inline spread="space-between" alignBlock="center" space="space.100">
                    <Inline space="space.100" alignBlock="center">
                      <Box xcss={noShrinkStyles}>
                        <Toggle
                          isChecked={check.enabled}
                          onChange={() => updateCheck(index, { enabled: !check.enabled })}
                          label={`Use ${check.title || 'this check'}`}
                        />
                      </Box>
                      <Stack space="space.0">
                        <Text
                          weight="semibold"
                          color={check.enabled ? 'color.text' : 'color.text.subtlest'}
                        >
                          {check.title || '(no title)'}
                        </Text>
                        <Text size="small" color="color.text.subtle">
                          {typeLabel(check.type)}
                          {check.owedBy ? ` · owed by ${check.owedBy}` : ''}
                          {check.enabled ? '' : ' · off'}
                        </Text>
                      </Stack>
                      {invalid && <Lozenge appearance="removed">Needs fixing</Lozenge>}
                    </Inline>
                    <Inline space="space.050">
                      <IconButton
                        icon={ArrowUpIcon}
                        label={`Move ${check.title || 'this check'} up`}
                        spacing="compact"
                        appearance="subtle"
                        isDisabled={index === 0}
                        onClick={() => move(index, -1)}
                        testId={`move-up-${index}`}
                      />
                      <IconButton
                        icon={ArrowDownIcon}
                        label={`Move ${check.title || 'this check'} down`}
                        spacing="compact"
                        appearance="subtle"
                        isDisabled={index === draft.checks.length - 1}
                        onClick={() => move(index, 1)}
                        testId={`move-down-${index}`}
                      />
                      <Button
                        spacing="compact"
                        aria-expanded={isOpen}
                        onClick={() => setOpen(isOpen ? null : check.id)}
                      >
                        {isOpen ? 'Done' : 'Edit'}
                      </Button>
                      <Button
                        spacing="compact"
                        appearance="subtle"
                        onClick={() => remove(index)}
                        testId={`remove-${index}`}
                        aria-label={`Remove ${check.title}`}
                      >
                        Remove
                      </Button>
                    </Inline>
                  </Inline>

                  {isOpen && (
                    <Stack space="space.150">
                      <Text size="small" color="color.text.subtle">
                        {TYPE_HELP[check.type]}
                      </Text>
                      {isNew ? (
                        <TextInput
                          label="Check ID"
                          required
                          value={check.id}
                          onChange={(id) => {
                            updateCheck(index, { id });
                            setOpen(id);
                          }}
                          error={e('id')}
                          help="Lower-case letters, digits and dashes. It cannot be changed after saving, because overrides refer to it."
                        />
                      ) : (
                        e('id') && <ErrorMessage>{e('id')}</ErrorMessage>
                      )}
                      <TextInput
                        label="Title"
                        required
                        value={check.title}
                        onChange={(title) => updateCheck(index, { title })}
                        error={e('title')}
                        maxLength={TITLE_MAX}
                        help={`Shown in the panel. ${check.title.length}/${TITLE_MAX}`}
                      />
                      {!INFO_TYPES.includes(check.type) && (
                        <>
                          <Choice
                            label="Owed by"
                            required
                            value={check.owedBy}
                            options={OWED_BY_OPTIONS}
                            onChange={(owedBy) => updateCheck(index, { owedBy })}
                            error={e('owedBy')}
                            help="Who needs to act when this check flags."
                          />
                          <TextInput
                            label="How to fix it"
                            required
                            value={check.fixHint}
                            onChange={(fixHint) => updateCheck(index, { fixHint })}
                            error={e('fixHint')}
                            maxLength={FIX_HINT_MAX}
                            help={`Shown when the check flags${check.owedBy === 'Requester' ? ', and to the requester on the portal, so write it to them' : ''}. ${check.fixHint.length}/${FIX_HINT_MAX}`}
                          />
                        </>
                      )}
                      <CheckParams
                        check={check}
                        fields={fields}
                        requestTypes={(requestTypes ?? []).filter((t) => t.id !== row.id)}
                        error={(key) => e(`params.${key}`)}
                        onChange={(params) =>
                          updateCheck(index, { params } as Partial<CheckConfig>)
                        }
                      />
                      {e('type') && <ErrorMessage>{e('type')}</ErrorMessage>}
                      {e('enabled') && <ErrorMessage>{e('enabled')}</ErrorMessage>}
                    </Stack>
                  )}
                </Stack>
              </Box>
            );
          })}
        </Stack>

        <Inline space="space.100" alignBlock="end">
          <Box xcss={xcss({ minWidth: '320px' })}>
            <Choice
              label="Add a check"
              value={addType}
              options={ALL_TYPES.map((t) => ({ label: typeLabel(t), value: t }))}
              onChange={setAddType}
              placeholder="Choose a check type…"
            />
          </Box>
          <Button onClick={add} isDisabled={!addType}>
            Add
          </Button>
        </Inline>

        {message && <SaveMessage kind={message.kind} text={message.text} />}

        <Inline spread="space-between" alignBlock="center">
          <Inline space="space.100">
            <Button appearance="primary" onClick={() => void save()} isLoading={saving}>
              Save definition
            </Button>
            <Button
              appearance="subtle"
              isDisabled={!dirty || saving}
              onClick={() => {
                setDraft(saved ? structuredClone(saved) : emptyDefinition(row));
                setErrors(new Map());
                setMessage(null);
              }}
            >
              Undo changes
            </Button>
          </Inline>
          {saved &&
            (confirmDelete ? (
              <Inline space="space.100" alignBlock="center">
                <Text>
                  Delete this definition? Requests of this type will no longer be checked.
                </Text>
                <Button appearance="danger" onClick={() => void destroy()} isLoading={saving}>
                  Delete
                </Button>
                <Button appearance="subtle" onClick={() => setConfirmDelete(false)}>
                  Cancel
                </Button>
              </Inline>
            ) : (
              <Button appearance="subtle" onClick={() => setConfirmDelete(true)}>
                Delete definition
              </Button>
            ))}
        </Inline>
      </Stack>
    </Box>
  );
}
