import { InlineError } from './InlineError';
import { useEffect, useRef, useState } from 'react';
import Button from '@atlaskit/button/new';
import { token } from '@atlaskit/tokens';
import Lozenge from '@atlaskit/lozenge';
import { Box, Inline, Stack, Text, xcss } from '@atlaskit/primitives';
import type { CheckOutcome, Outcome } from '../types';
import { OverrideForm } from './OverrideForm';
import { formatRunTime } from './ResultHeader';
import { CheckCircleIcon, MinusIcon, StatusInformationIcon, StatusWarningIcon } from '../icons';

const OUTCOME_LABEL: Record<Outcome, string> = {
  pass: 'Pass',
  flag: 'Flag',
  na: 'Not applicable',
  overridden: 'Overridden',
};

function OutcomeIcon({ outcome, suggestion }: { outcome: Outcome; suggestion: boolean }) {
  if (suggestion) {
    return <StatusInformationIcon label="Suggestion" color={token('color.icon.information')} />;
  }
  const label = OUTCOME_LABEL[outcome];
  switch (outcome) {
    case 'pass':
      return <CheckCircleIcon label={label} color={token('color.icon.success')} />;
    case 'flag':
      return <StatusWarningIcon label={label} color={token('color.icon.warning')} />;
    case 'overridden':
      return <StatusInformationIcon label={label} color={token('color.icon.discovery')} />;
    default:
      return <MinusIcon label={label} color={token('color.icon.subtle')} />;
  }
}

const rowStyles = xcss({
  paddingBlock: 'space.100',
  borderBlockEndWidth: 'border.width',
  borderBlockEndStyle: 'solid',
  borderBlockEndColor: 'color.border',
});

const iconStyles = xcss({ flexShrink: 0, paddingBlockStart: 'space.025' });

const evidenceStyles = xcss({
  backgroundColor: 'color.background.neutral',
  borderRadius: 'radius.small',
  paddingInline: 'space.050',
});

export interface OverrideActions {
  /** Whether the current user may override (service desk agents only). */
  canOverride: boolean;
  /** Display names by accountId, for "Overridden by". */
  names: Record<string, string>;
  /** Each resolves to an error message, or null on success. */
  onOverride: (checkId: string, note: string) => Promise<string | null>;
  onRemove: (checkId: string) => Promise<string | null>;
}

interface Props extends OverrideActions {
  outcomes: CheckOutcome[];
}

/**
 * One row per check: outcome icon, title, reason, owed-by, fix hint and evidence (T041), plus
 * the override form on flags and the override details with Remove on overridden rows (T051).
 */
export function CheckList({ outcomes, ...actions }: Props) {
  const [editing, setEditing] = useState<string | null>(null);
  // Where keyboard focus goes once the row has re-rendered: the Override… button after a cancel
  // or a removed override, the Remove override button after an override is saved. Without this,
  // focus falls back to the page when the form or button it was on disappears.
  const [focusTarget, setFocusTarget] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!focusTarget) return;
    listRef.current?.querySelector<HTMLElement>(`[data-testid="${focusTarget}"]`)?.focus();
    setFocusTarget(null);
  }, [focusTarget, outcomes]);
  if (outcomes.length === 0) return null;
  const actionsWithFocus: OverrideActions = {
    ...actions,
    onRemove: async (checkId) => {
      const error = await actions.onRemove(checkId);
      if (!error) setFocusTarget(`override-${checkId}`);
      return error;
    },
  };
  return (
    <Stack as="ul" ref={listRef} xcss={xcss({ padding: 'space.0', margin: 'space.0' })}>
      {outcomes.map((o) => {
        // Information-only rows (FR-020, FR-076, FR-079): never a flag.
        const suggestion = o.info && o.outcome === 'pass';
        const isRouting = o.type === 'routingHint';
        return (
          <Box as="li" key={o.checkId} xcss={rowStyles}>
            <Inline space="space.100" alignBlock="start">
              <Box xcss={iconStyles}>
                <OutcomeIcon outcome={o.outcome} suggestion={suggestion} />
              </Box>
              <Stack space="space.050" grow="fill">
                <Inline space="space.100" alignBlock="center" shouldWrap>
                  <Text weight="semibold">{o.title}</Text>
                  {o.owedBy && (o.outcome === 'flag' || o.outcome === 'overridden') && (
                    <Lozenge appearance="moved">Owed by {o.owedBy}</Lozenge>
                  )}
                  {o.outcome === 'overridden' && <Lozenge appearance="new">Overridden</Lozenge>}
                  {o.outcome === 'na' && <Lozenge>N/A</Lozenge>}
                  {suggestion && (
                    <Lozenge appearance="inprogress">{isRouting ? 'Suggestion' : 'Information'}</Lozenge>
                  )}
                </Inline>
                <Text color={o.outcome === 'na' ? 'color.text.subtle' : 'color.text'}>
                  {o.reason}
                </Text>
                {suggestion && (
                  <Text size="small" color="color.text.subtle">
                    {isRouting
                      ? 'Information only. A person decides; nothing is reassigned.'
                      : 'Information only. Never counted as a flag.'}
                  </Text>
                )}
                {o.evidence && (
                  <Text size="small">
                    <Box as="span" xcss={evidenceStyles}>
                      {o.evidence}
                    </Box>
                  </Text>
                )}
                {o.outcome === 'flag' && o.fixHint && (
                  <Text size="small" color="color.text.subtle">
                    How to fix: {o.fixHint}
                  </Text>
                )}
                {o.outcome === 'overridden' && o.override && (
                  <OverrideDetails outcome={o} actions={actionsWithFocus} />
                )}
                {o.outcome === 'flag' && actions.canOverride && editing !== o.checkId && (
                  <Box>
                    <Button
                      appearance="subtle"
                      spacing="compact"
                      onClick={() => setEditing(o.checkId)}
                      testId={`override-${o.checkId}`}
                      aria-label={`Override ${o.title}`}
                    >
                      Override…
                    </Button>
                  </Box>
                )}
                {o.outcome === 'flag' && editing === o.checkId && (
                  <OverrideForm
                    checkTitle={o.title}
                    onCancel={() => {
                      setEditing(null);
                      setFocusTarget(`override-${o.checkId}`);
                    }}
                    onSubmit={async (note) => {
                      const error = await actions.onOverride(o.checkId, note);
                      if (!error) {
                        setEditing(null);
                        setFocusTarget(`remove-${o.checkId}`);
                      }
                      return error;
                    }}
                  />
                )}
              </Stack>
            </Inline>
          </Box>
        );
      })}
    </Stack>
  );
}

function OverrideDetails({
  outcome,
  actions,
}: {
  outcome: CheckOutcome;
  actions: OverrideActions;
}) {
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const override = outcome.override;
  if (!override) return null;
  const who = actions.names[override.by] ?? 'a service desk agent';

  const remove = async () => {
    if (removing) return;
    setRemoving(true);
    setError(null);
    const message = await actions.onRemove(outcome.checkId);
    setRemoving(false);
    if (message) setError(message);
  };

  return (
    <Stack space="space.050">
      <Text size="small" color="color.text.subtle">
        Overridden by {who}, {formatRunTime(override.at)}
      </Text>
      <Text size="small">
        <Box as="span" xcss={evidenceStyles}>
          Note: {override.note}
        </Box>
      </Text>
      {actions.canOverride && (
        <Box>
          <Button
            appearance="subtle"
            spacing="compact"
            onClick={() => void remove()}
            isLoading={removing}
            testId={`remove-${outcome.checkId}`}
            aria-label={`Remove override on ${outcome.title}`}
          >
            Remove override
          </Button>
        </Box>
      )}
      <div aria-live="polite">{error && <InlineError>{error}</InlineError>}</div>
    </Stack>
  );
}
