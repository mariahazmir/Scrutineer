import { token } from '@atlaskit/tokens';
import Lozenge from '@atlaskit/lozenge';
import { Box, Inline, Stack, Text, xcss } from '@atlaskit/primitives';
import type { CheckOutcome, Outcome } from '../types';
import { CheckCircleIcon, MinusIcon, StatusInformationIcon, StatusWarningIcon } from '../icons';

const OUTCOME_LABEL: Record<Outcome, string> = {
  pass: 'Pass',
  flag: 'Flag',
  na: 'Not applicable',
  overridden: 'Overridden',
};

function OutcomeIcon({ outcome }: { outcome: Outcome }) {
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

/** One row per check: outcome icon, title, reason, owed-by, fix hint and evidence (T041). */
export function CheckList({ outcomes }: { outcomes: CheckOutcome[] }) {
  if (outcomes.length === 0) return null;
  return (
    <Stack as="ul" xcss={xcss({ padding: 'space.0', margin: 'space.0' })}>
      {outcomes.map((o) => (
        <Box as="li" key={o.checkId} xcss={rowStyles}>
          <Inline space="space.100" alignBlock="start">
            <Box xcss={iconStyles}>
              <OutcomeIcon outcome={o.outcome} />
            </Box>
            <Stack space="space.050" grow="fill">
              <Inline space="space.100" alignBlock="center" shouldWrap>
                <Text weight="semibold">{o.title}</Text>
                {o.owedBy && o.outcome === 'flag' && (
                  <Lozenge appearance="moved">Owed by {o.owedBy}</Lozenge>
                )}
                {o.outcome === 'overridden' && <Lozenge appearance="new">Overridden</Lozenge>}
                {o.outcome === 'na' && <Lozenge>N/A</Lozenge>}
              </Inline>
              <Text color={o.outcome === 'na' ? 'color.text.subtle' : 'color.text'}>
                {o.reason}
              </Text>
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
            </Stack>
          </Inline>
        </Box>
      ))}
    </Stack>
  );
}
