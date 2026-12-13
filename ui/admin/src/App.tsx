import { useCallback, useEffect, useState } from 'react';
import { DISCLAIMER } from '../../../src/contracts/disclaimer';
import { Box, Stack, Text, xcss } from '@atlaskit/primitives';
import SectionMessage from '@atlaskit/section-message';
import Spinner from '@atlaskit/spinner';
import Tabs, { Tab, TabList, TabPanel } from '@atlaskit/tabs';
import { call, errorOf, type ApiError } from './api';
import { DefinitionEditor } from './components/DefinitionEditor';
import { InsightsTab } from './components/InsightsTab';
import { PresetDialog } from './components/PresetDialog';
import { RequestTypeList } from './components/RequestTypeList';
import { SettingsSection } from './components/SettingsSection';
import type { AdminState, PresetSummary, RequestTypeRow } from './types';

type Panel = { kind: 'edit'; row: RequestTypeRow } | { kind: 'preset'; row: RequestTypeRow } | null;

const pageStyles = xcss({
  maxWidth: '960px',
  paddingBlock: 'space.100',
  paddingInline: 'space.0',
});

const tabPanelStyles = xcss({ paddingBlockStart: 'space.200', width: '100%' });

/** The Scrutineer admin page (US3): settings, then each request type's definition of ready. */
export default function App() {
  const [state, setState] = useState<AdminState | null>(null);
  const [presets, setPresets] = useState<PresetSummary[]>([]);
  const [error, setError] = useState<ApiError | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const next = await call<AdminState>('getAdminState');
      setState(next);
      setError(null);
    } catch (e) {
      setError(errorOf(e));
    }
  }, []);

  useEffect(() => {
    void load();
    call<{ presets: PresetSummary[] }>('listPresets')
      .then((res) => setPresets(res.presets))
      .catch(() => setPresets([]));
  }, [load]);

  if (error && !state) {
    return (
      <Box xcss={pageStyles}>
        <SectionMessage
          appearance={error.code === 'FORBIDDEN' ? 'warning' : 'error'}
          title={
            error.code === 'FORBIDDEN' ? 'Jira administrators only' : 'Could not load the settings'
          }
        >
          <Text as="p">{error.message}</Text>
        </SectionMessage>
      </Box>
    );
  }
  if (!state) {
    return (
      <Box xcss={pageStyles}>
        <Spinner label="Loading Scrutineer settings" />
      </Box>
    );
  }

  const selectedId = panel?.row.id ?? null;
  return (
    <Box xcss={pageStyles} as="main">
      <Stack space="space.300">
        <Stack space="space.100">
          {/* Jira already shows the page title "Scrutineer" above this frame. */}
          <Text as="p" color="color.text.subtle">
            Set which legal requests are checked, and what “ready for review” means for each request
            type. {DISCLAIMER}
          </Text>
        </Stack>

        {!state.settings && <SettingsSection state={state} onSaved={load} />}

        {state.settings && (
          <Tabs id="scrutineer-admin-tabs">
            <TabList>
              <Tab>Setup</Tab>
              <Tab>Insights</Tab>
            </TabList>
            <TabPanel>
              <Box xcss={tabPanelStyles}>
                <Stack space="space.300">
                  <SettingsSection state={state} onSaved={load} />
                  {notice && (
                    <SectionMessage appearance="success">
                      <Text as="p" role="status">
                        {notice}
                      </Text>
                    </SectionMessage>
                  )}
                  <RequestTypeList
                    requestTypes={state.requestTypes}
                    selectedId={selectedId}
                    onEdit={(row) => {
                      setNotice(null);
                      setPanel({ kind: 'edit', row });
                    }}
                    onPreset={(row) => {
                      setNotice(null);
                      setPanel({ kind: 'preset', row });
                    }}
                  />
                  {panel?.kind === 'edit' && (
                    <DefinitionEditor
                      key={panel.row.id}
                      row={panel.row}
                      requestTypes={state.requestTypes}
                      onClose={() => {
                        const id = panel.row.id;
                        setPanel(null);
                        // Back to the Edit button the editor was opened from.
                        requestAnimationFrame(() =>
                          document
                            .querySelector<HTMLElement>(`[data-testid="edit-${id}"]`)
                            ?.focus(),
                        );
                      }}
                      onSaved={load}
                    />
                  )}
                  {panel?.kind === 'preset' && (
                    <PresetDialog
                      key={panel.row.id}
                      presets={presets}
                      requestTypes={state.requestTypes}
                      initialRequestTypeId={panel.row.id}
                      onClose={() => setPanel(null)}
                      onApplied={async (row) => {
                        await load();
                        setNotice(`Preset applied to ${row.name}. Review the checks below.`);
                        setPanel({ kind: 'edit', row });
                      }}
                    />
                  )}
                </Stack>
              </Box>
            </TabPanel>
            <TabPanel>
              <Box xcss={tabPanelStyles}>
                {/* Mounted only while selected, so insights load when the tab is opened. */}
                <InsightsTab />
              </Box>
            </TabPanel>
          </Tabs>
        )}
      </Stack>
    </Box>
  );
}
