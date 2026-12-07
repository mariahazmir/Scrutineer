import { useCallback, useEffect, useRef, useState } from 'react';
import Button from '@atlaskit/button/new';
import { Stack, Text } from '@atlaskit/primitives';
import SectionMessage from '@atlaskit/section-message';
import Spinner from '@atlaskit/spinner';
import { call } from './api';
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
  // A ref, not state, so a fast double click cannot start two runs.
  const inFlight = useRef(false);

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
      } else {
        setRunError(res.error.message);
      }
    } catch (e) {
      setRunError(e instanceof Error ? e.message : String(e));
    } finally {
      inFlight.current = false;
      setRunning(false);
    }
  }, [load]);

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
      <ResultHeader result={result} running={running} onRun={() => void run()} canRun={!running} />

      {runError && (
        <SectionMessage appearance="error" title="The check did not run">
          <Text>{runError}</Text>
        </SectionMessage>
      )}

      {!state.definition && (
        <SectionMessage appearance="warning" title="No definition of ready">
          <Text>
            This request type has no definition of ready, so Scrutineer cannot mark it Ready. Ask a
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
        <CheckList outcomes={result.outcomes} />
      )}

      {state.definition && <DefinitionSection definition={state.definition} />}

      <Text size="small" color="color.text.subtlest">
        Scrutineer checks process steps only, not legal content.
        {state.privacyMode ? ' Privacy mode is on: document text is not read.' : ''}
      </Text>
    </Stack>
  );
}
