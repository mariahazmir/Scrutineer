import { token } from '@atlaskit/tokens';
import Button from '@atlaskit/button/new';
import Heading from '@atlaskit/heading';
import Lozenge from '@atlaskit/lozenge';
import { Box, Inline, Stack, Text } from '@atlaskit/primitives';
import type { ReadinessResult, Trigger } from '../types';
import { CheckCircleIcon, StatusWarningIcon } from '../icons';

const TRIGGER_LABEL: Record<Trigger, string> = {
  manual: 'run by hand',
  auto: 'automatic',
  agent: 'from Rovo',
};

export function formatRunTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

interface Props {
  result: ReadinessResult | null;
  running: boolean;
  onRun: () => void;
}

/**
 * Overall result plus the Run button (T040). Ready for review is green with a check icon and Needs
 * attention is amber with a warning icon and the count, so colour is never the only signal.
 */
export function ResultHeader({ result, running, onRun }: Props) {
  return (
    <Stack space="space.100">
      <Inline space="space.100" alignBlock="center" spread="space-between">
        <Summary result={result} />
        {/* Not disabled while running: a disabled button drops keyboard focus. App ignores repeat clicks. */}
        <Button appearance="primary" onClick={onRun} isLoading={running}>
          {result ? 'Run check again' : 'Run check'}
        </Button>
      </Inline>
      {result && (
        <Inline space="space.100" alignBlock="center" shouldWrap>
          <Text size="small" color="color.text.subtle">
            Last checked {formatRunTime(result.runAt)} ({TRIGGER_LABEL[result.trigger]})
          </Text>
          {/* T079: the run itself says whether document text was read, whatever today's setting. */}
          {result.privacyMode && <Lozenge appearance="inprogress">Privacy mode on</Lozenge>}
        </Inline>
      )}
    </Stack>
  );
}

function Summary({ result }: { result: ReadinessResult | null }) {
  if (!result) {
    return (
      <Heading size="small" as="h2">
        Not checked yet
      </Heading>
    );
  }
  if (result.overall === 'ready') {
    return (
      <Inline space="space.075" alignBlock="center">
        <CheckCircleIcon label="" color={token('color.icon.success')} />
        <Heading size="small" as="h2">
          Ready for review
        </Heading>
      </Inline>
    );
  }
  if (result.overall === 'attention') {
    return (
      <Inline space="space.075" alignBlock="center">
        <StatusWarningIcon label="" color={token('color.icon.warning')} />
        <Heading size="small" as="h2">
          Needs attention ({result.flagCount})
        </Heading>
      </Inline>
    );
  }
  return (
    <Box>
      <Heading size="small" as="h2">
        Not checked
      </Heading>
    </Box>
  );
}
