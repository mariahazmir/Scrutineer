import { useCallback, useEffect, useRef, useState } from 'react';
import { DISCLAIMER } from '../../../src/contracts/disclaimer';
import Button from '@atlaskit/button/new';
import { Stack, Text } from '@atlaskit/primitives';
import SectionMessage from '@atlaskit/section-message';
import Spinner from '@atlaskit/spinner';
import { call, displayNames } from './api';
import { CheckList } from './components/CheckList';
import { DefinitionSection } from './components/DefinitionSection';
import { ResultHeader } from './components/ResultHeader';
import type { PanelState, RunCheckResponse } from './types';

type Load =
  { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'ready'; state: PanelState };

/** The readiness panel (T043). */
export default function App() {
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  // Read out by screen readers when a run or an override changes the result. The sequence number
  // re-mounts the text so the same result is announced again after another run.
  const [announcement, setAnnouncement] = useState({ seq: 0, text: '' });
  const announce = useCallback((result: RunCheckResponse['result']) => {
    setAnnouncement((prev) => ({
      seq: prev.seq + 1,
      text: `Check finished: ${resultLabel(result)}.`,
    }));
  }, []);
  // A ref, not state, so a fast double click cannot start two runs.
  const inFlight = useRef(false);
  const [names, setNames] = useState<Record<string, string>>({});

  const overriders = load.kind === 'ready' ? overrideAuthors(load.state.result) : '';
  useEffect(() => {
    if (!overriders) return;
    let live = true;
    void displayNames(overriders.split(',')).then((found) => {
      if (live) setNames((prev) => ({ ...prev, ...found }));
    });
    return () => {
      live = false;
    };
  }, [overriders]);

  const refresh = useCallback(async () => {
    setLoad({ kind: 'loading' });
    try {
      const res = await call<PanelState>('getPanelState');
      setLoad(
        res.ok ? { kind: 'ready', state: res.data } : { kind: 'error', message: res.error.message },
      );
    } catch (e) {
      setLoad({ kind: 'error', message: e instanceof Error ? e.message : String(e) });
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const run = useCallback(async () => {
    if (inFlight.current || load.kind !== 'ready') return;
    inFlight.current = true;
    setRunning(true);
    setRunError(null);
    try {
      const res = await call<RunCheckResponse>('runCheck');
      if (res.ok) {
        setLoad({
          kind: 'ready',
          state: { ...load.state, result: res.data.result, definitionChanged: false },
        });
        announce(res.data.result);
      } else {
        setRunError(res.error.message);
      }
    } catch (e) {
      setRunError(e instanceof Error ? e.message : String(e));
    } finally {
      inFlight.current = false;
      setRunning(false);
    }
  }, [load, announce]);

  /** Calls setOverride/removeOverride and shows the re-run result. Returns an error message. */
  const changeOverride = useCallback(
    async (name: 'setOverride' | 'removeOverride', payload: Record<string, string>) => {
      try {
        const res = await call<RunCheckResponse>(name, payload);
        if (!res.ok) return res.error.message;
        announce(res.data.result);
        setLoad((prev) =>
          prev.kind === 'ready'
            ? {
                kind: 'ready',
                state: { ...prev.state, result: res.data.result, definitionChanged: false },
              }
            : prev,
        );
        return null;
      } catch (e) {
        return e instanceof Error ? e.message : String(e);
      }
    },
    [announce],
  );

  if (load.kind === 'loading') return <Spinner size="medium" label="Loading Scrutineer" />;

  if (load.kind === 'error') {
    return (
      <SectionMessage
        appearance="error"
        title="Scrutineer could not load"
        actions={[
          <Button key="retry" onClick={() => void refresh()}>
            Try again
          </Button>,
        ]}
      >
        <Text>{load.message}</Text>
      </SectionMessage>
    );
  }

  const { state } = load;

  if (!state.configured) {
    return (
      <SectionMessage appearance="information" title="Scrutineer is not set up yet">
        <Text>
          Ask a Jira administrator to choose the legal project and its definitions of ready.
        </Text>
      </SectionMessage>
    );
  }

  if (!state.isRequest) {
    return (
      <SectionMessage appearance="information" title="Not a service request">
        <Text>Scrutineer only checks service requests. This work item has no request type.</Text>
      </SectionMessage>
    );
  }

  const result = state.result;

  return (
    <Stack space="space.200">
      <div role="status" style={visuallyHidden}>
        <span key={announcement.seq}>{announcement.text}</span>
      </div>
      <ResultHeader result={result} running={running} onRun={() => void run()} />

      {runError && (
        <SectionMessage appearance="error" title="The check did not run">
          <Text>{runError}</Text>
        </SectionMessage>
      )}

      {!state.definition && (
        <SectionMessage appearance="warning" title="No definition of ready">
          <Text>
            This request type has no definition of ready, so Scrutineer cannot mark it Ready for review. Ask a
            Jira administrator to add one.
          </Text>
        </SectionMessage>
      )}

      {state.definitionChanged && state.definition && (
        <SectionMessage appearance="information" title="Definition changed">
          <Text>
            The definition of ready has changed since this check ran. Run the check again to use the
            new rules.
          </Text>
        </SectionMessage>
      )}

      {result && result.overall !== 'no-definition' && result.overall !== 'not-a-request' && (
        <CheckList
          outcomes={result.outcomes}
          canOverride={state.canOverride}
          names={names}
          onOverride={(checkId, note) => changeOverride('setOverride', { checkId, note })}
          onRemove={(checkId) => changeOverride('removeOverride', { checkId })}
        />
      )}

      {state.definition && <DefinitionSection definition={state.definition} />}

      <Text size="small" color="color.text.subtlest">
        {DISCLAIMER}
        {state.privacyMode ? ' Privacy mode is on: document text is not read.' : ''}
      </Text>
    </Stack>
  );
}

const visuallyHidden = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const;

function resultLabel(result: RunCheckResponse['result']): string {
  if (result.overall === 'ready') return 'Ready for review';
  if (result.overall === 'attention') {
    return `Needs attention, ${result.flagCount} ${result.flagCount === 1 ? 'item' : 'items'}`;
  }
  return 'No definition of ready';
}

/** Comma-joined accountIds of everyone who overrode a check, stable for useEffect. */
function overrideAuthors(result: PanelState['result']): string {
  const ids = (result?.outcomes ?? []).flatMap((o) => (o.override ? [o.override.by] : []));
  return [...new Set(ids)].sort().join(',');
}
