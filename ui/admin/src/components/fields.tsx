/**
 * Small labelled inputs used across the admin page, built from @atlaskit/form's Label,
 * RequiredAsterisk, HelperMessage and ErrorMessage so they look like Jira's own settings forms.
 * Each one shows its validation message under the control and links it with aria-describedby,
 * so errors from VALIDATION.details appear next to the field that caused them (FR-056).
 *
 * Form's `Field` is not used: it keeps its own value and runs its own validation, while these
 * inputs are controlled and their errors come from the server.
 */
import { useEffect, useId, useState, type ReactNode } from 'react';
import { ErrorMessage, HelperMessage, Label, RequiredAsterisk, ValidMessage } from '@atlaskit/form';
import { Box, Stack } from '@atlaskit/primitives';
import Select from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import TextArea from '@atlaskit/textarea';
import VisuallyHidden from '@atlaskit/visually-hidden';
import type { FieldOption } from '../types';

interface WrapProps {
  label: string;
  help?: string;
  error?: string | undefined;
  required?: boolean;
  children: (ids: { inputId: string; describedBy: string | undefined }) => ReactNode;
}

export function LabeledField({ label, help, error, required, children }: WrapProps) {
  const inputId = useId();
  const helpId = useId();
  const errorId = useId();
  const describedBy = [error ? errorId : '', help ? helpId : ''].filter(Boolean).join(' ');
  return (
    <Stack space="space.050">
      <Label htmlFor={inputId}>
        {label}
        {required && (
          <>
            <RequiredAsterisk />
            {/* The asterisk is hidden from screen readers. */}
            <VisuallyHidden> (required)</VisuallyHidden>
          </>
        )}
      </Label>
      {children({ inputId, describedBy: describedBy || undefined })}
      {/* The ids sit on wrappers: the messages only get ids inside a Form Field. */}
      {error && (
        <Box id={errorId}>
          <ErrorMessage>{error}</ErrorMessage>
        </Box>
      )}
      {help && (
        <Box id={helpId}>
          <HelperMessage>{help}</HelperMessage>
        </Box>
      )}
    </Stack>
  );
}

/**
 * The result of a save or apply: an icon plus colour (never colour alone), announced to screen
 * readers as an alert for errors and a status for success.
 */
export function SaveMessage({ kind, text }: { kind: 'error' | 'success'; text: string }) {
  return (
    <Box role={kind === 'error' ? 'alert' : 'status'}>
      {kind === 'error' ? <ErrorMessage>{text}</ErrorMessage> : <ValidMessage>{text}</ValidMessage>}
    </Box>
  );
}

interface TextProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  help?: string;
  error?: string | undefined;
  required?: boolean;
  placeholder?: string;
  maxLength?: number;
}

export function TextInput({
  label,
  value,
  onChange,
  help,
  error,
  required,
  placeholder,
  maxLength,
}: TextProps) {
  return (
    <LabeledField label={label} help={help} error={error} required={required}>
      {({ inputId, describedBy }) => (
        <Textfield
          id={inputId}
          value={value}
          placeholder={placeholder}
          isInvalid={!!error}
          aria-describedby={describedBy}
          onChange={(e) => onChange(e.currentTarget.value)}
          {...(maxLength ? { maxLength } : {})}
        />
      )}
    </LabeledField>
  );
}

interface NumberProps {
  label: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  help?: string;
  error?: string | undefined;
  required?: boolean;
}

export function NumberInput({ label, value, onChange, help, error, required }: NumberProps) {
  return (
    <LabeledField label={label} help={help} error={error} required={required}>
      {({ inputId, describedBy }) => (
        <Textfield
          id={inputId}
          type="number"
          min={0}
          value={value === undefined ? '' : String(value)}
          isInvalid={!!error}
          aria-describedby={describedBy}
          onChange={(e) => {
            const text = e.currentTarget.value.trim();
            const n = Number(text);
            onChange(text === '' || !Number.isFinite(n) ? undefined : n);
          }}
        />
      )}
    </LabeledField>
  );
}

interface ListProps {
  label: string;
  value: string[] | undefined;
  onChange: (value: string[]) => void;
  help?: string;
  error?: string | undefined;
  required?: boolean;
  /** "comma" for short words, "line" for regex patterns (which may contain commas). */
  separator?: 'comma' | 'line';
  placeholder?: string;
}

/**
 * A list edited as text. Keeps the raw text while typing, so a trailing comma or blank line
 * is not eaten, and reports the trimmed, non-empty items.
 */
export function ListInput({
  label,
  value,
  onChange,
  help,
  error,
  required,
  separator = 'comma',
  placeholder,
}: ListProps) {
  const join = (items: string[] | undefined) =>
    (items ?? []).join(separator === 'comma' ? ', ' : '\n');
  const [text, setText] = useState(() => join(value));
  const parse = (raw: string) =>
    raw
      .split(separator === 'comma' ? ',' : '\n')
      .map((s) => s.trim())
      .filter((s) => s !== '');
  // Follow outside changes (another check selected, preset applied) without fighting the user.
  useEffect(() => {
    if (JSON.stringify(parse(text)) !== JSON.stringify(value ?? [])) setText(join(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <LabeledField label={label} help={help} error={error} required={required}>
      {({ inputId, describedBy }) =>
        separator === 'comma' ? (
          <Textfield
            id={inputId}
            value={text}
            placeholder={placeholder}
            isInvalid={!!error}
            aria-describedby={describedBy}
            onChange={(e) => {
              setText(e.currentTarget.value);
              onChange(parse(e.currentTarget.value));
            }}
          />
        ) : (
          <TextArea
            id={inputId}
            value={text}
            placeholder={placeholder}
            isInvalid={!!error}
            aria-describedby={describedBy}
            minimumRows={3}
            resize="vertical"
            onChange={(e) => {
              setText(e.currentTarget.value);
              onChange(parse(e.currentTarget.value));
            }}
          />
        )
      }
    </LabeledField>
  );
}

export interface Option<V extends string = string> {
  label: string;
  value: V;
}

interface ChoiceProps<V extends string> {
  label: string;
  value: V | undefined;
  options: Option<V>[];
  onChange: (value: V | undefined) => void;
  help?: string;
  error?: string | undefined;
  required?: boolean;
  clearable?: boolean;
  disabled?: boolean;
  placeholder?: string;
}

export function Choice<V extends string>({
  label,
  value,
  options,
  onChange,
  help,
  error,
  required,
  clearable,
  disabled,
  placeholder,
}: ChoiceProps<V>) {
  const selected = options.find((o) => o.value === value) ?? null;
  return (
    <LabeledField label={label} help={help} error={error} required={required}>
      {({ inputId, describedBy }) => (
        <Select<Option<V>>
          inputId={inputId}
          aria-describedby={describedBy}
          options={options}
          value={selected}
          isClearable={!!clearable}
          isDisabled={!!disabled}
          isInvalid={!!error}
          placeholder={placeholder ?? 'Choose…'}
          onChange={(option) => onChange(option ? (option as Option<V>).value : undefined)}
          menuPosition="fixed"
        />
      )}
    </LabeledField>
  );
}

interface FieldPickerProps {
  label: string;
  value: string | undefined;
  fields: FieldOption[];
  onChange: (field: FieldOption | undefined) => void;
  help?: string;
  error?: string | undefined;
  required?: boolean;
}

/** Picks a Jira field. Shows the ID too, since custom fields often share names. */
export function FieldPicker({
  label,
  value,
  fields,
  onChange,
  help,
  error,
  required,
}: FieldPickerProps) {
  const options = fields.map((f) => ({ label: `${f.name} (${f.id})`, value: f.id }));
  // Keep an unknown or placeholder value visible rather than silently dropping it.
  if (value && !fields.some((f) => f.id === value)) options.unshift({ label: value, value });
  return (
    <Choice
      label={label}
      value={value}
      options={options}
      help={help}
      error={error}
      required={required}
      clearable={!required}
      placeholder="Choose a field…"
      onChange={(id) =>
        onChange(id ? (fields.find((f) => f.id === id) ?? { id, name: id, type: '' }) : undefined)
      }
    />
  );
}
