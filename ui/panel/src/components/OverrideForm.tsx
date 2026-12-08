import { InlineError } from './InlineError';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import Button from '@atlaskit/button/new';
import { Box, Inline, Stack, Text, xcss } from '@atlaskit/primitives';
import TextArea from '@atlaskit/textarea';

/** Same limit as the backend (data-model.md Override.note). */
export const NOTE_MAX = 500;

interface Props {
  checkTitle: string;
  /** Resolves to an error message to show, or null on success. */
  onSubmit: (note: string) => Promise<string | null>;
  onCancel: () => void;
}

const formStyles = xcss({
  padding: 'space.100',
  borderRadius: 'radius.small',
  backgroundColor: 'color.background.neutral.subtle.hovered',
});

/**
 * Inline override form (T051). It sits inside the flagged row rather than in a modal: the panel
 * is an auto-sized iframe, so a fixed-position modal would be clipped to the panel's height.
 * Focus moves into the note on open and Escape cancels, so it works from the keyboard.
 */
export function OverrideForm({ checkTitle, onSubmit, onCancel }: Props) {
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const labelId = useId();
  const helpId = useId();
  const errorId = useId();
  const inputId = useId();

  useEffect(() => ref.current?.focus(), []);

  const length = note.trim().length;
  const tooLong = length > NOTE_MAX;

  const submit = async () => {
    if (saving) return;
    if (length === 0) {
      setError('A note is required. Say why this flag can be overridden.');
      ref.current?.focus();
      return;
    }
    if (tooLong) return;
    setSaving(true);
    setError(null);
    const message = await onSubmit(note);
    setSaving(false);
    if (message) setError(message);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onCancel();
    }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      void submit();
    }
  };

  return (
    <Box xcss={formStyles} onKeyDown={onKeyDown}>
      <Stack space="space.075">
        <label id={labelId} htmlFor={inputId}>
          <Text weight="semibold" size="small">
            Override "{checkTitle}": why is this OK? (required)
          </Text>
        </label>
        <TextArea
          ref={ref}
          id={inputId}
          value={note}
          onChange={(e) => {
            setNote(e.currentTarget.value);
            if (error) setError(null);
          }}
          isInvalid={!!error || tooLong}
          isRequired
          minimumRows={2}
          resize="vertical"
          aria-labelledby={labelId}
          aria-describedby={error ? `${errorId} ${helpId}` : helpId}
          placeholder="For example: CFO approved by phone on 11 Dec."
        />
        <Inline spread="space-between" alignBlock="center">
          {/* Only the error is announced; the counter changes on every keystroke. */}
          <Stack space="space.025">
            <div aria-live="polite">{error && <InlineError id={errorId}>{error}</InlineError>}</div>
            {tooLong ? (
              <InlineError id={helpId}>{`${length}/${NOTE_MAX} characters`}</InlineError>
            ) : (
              <Text id={helpId} size="small" color="color.text.subtle">
                {`${length}/${NOTE_MAX} characters`}
              </Text>
            )}
          </Stack>
          <Inline space="space.075">
            <Button appearance="subtle" spacing="compact" onClick={onCancel} isDisabled={saving}>
              Cancel
            </Button>
            <Button
              appearance="primary"
              spacing="compact"
              onClick={() => void submit()}
              isLoading={saving}
              isDisabled={tooLong}
            >
              Override
            </Button>
          </Inline>
        </Inline>
      </Stack>
    </Box>
  );
}
