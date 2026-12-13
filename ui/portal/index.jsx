/**
 * "Still needed from you" on the customer portal (FR-025). UI Kit, bundled by Forge from the
 * root package.json. Shows the requester only what the legal team still needs from them, with
 * the team's own fix hint, from the last saved check. Nothing about other owners or the draft.
 */
import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Icon, Inline, Spinner, Stack, Text } from '@forge/react';
import { invoke } from '@forge/bridge';
import { portalAsOf } from '../../src/contracts/disclaimer';

function formatDate(iso) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function StillNeeded() {
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    invoke('getStillNeeded')
      .then((response) =>
        setState(response?.ok ? { loading: false, data: response.data } : { loading: false, failed: true }),
      )
      .catch(() => setState({ loading: false, failed: true }));
  }, []);

  if (state.loading) return <Spinner label="Loading" size="small" />;
  if (state.failed) return <Text color="color.text.subtle">This list could not be loaded. Please refresh the page.</Text>;

  const { checked, checkedAt, items, disclaimer } = state.data;
  const note = disclaimer && (
    <Text size="small" color="color.text.subtle">
      {disclaimer}
    </Text>
  );
  if (!checked) {
    return (
      <Stack space="space.150">
        <Text color="color.text.subtle">
          Nothing yet. If the legal team needs anything more from you, it will be listed here.
        </Text>
        {note}
      </Stack>
    );
  }

  const when = formatDate(checkedAt);
  return (
    <Stack space="space.150">
      {items.length === 0 ? (
        <Inline space="space.100" alignBlock="start">
          <Icon glyph="check-circle" label="Done" color="color.icon.success" />
          <Text>Nothing is needed from you right now.</Text>
        </Inline>
      ) : (
        items.map((item) => (
          <Inline key={item.title} space="space.100" alignBlock="start">
            <Icon glyph="status-warning" label="Needed" color="color.icon.warning" />
            <Stack space="space.025">
              <Text weight="semibold">{item.title}</Text>
              {item.fix && <Text>{item.fix}</Text>}
            </Stack>
          </Inline>
        ))
      )}
      {when && (
        <Text size="small" color="color.text.subtle">
          {portalAsOf(when)}
        </Text>
      )}
      {note}
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <StillNeeded />
  </React.StrictMode>,
);
