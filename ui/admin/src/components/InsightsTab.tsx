import { useCallback, useEffect, useState } from 'react';
import Button from '@atlaskit/button/new';
import DynamicTable from '@atlaskit/dynamic-table';
import Heading from '@atlaskit/heading';
import { Inline, Stack, Text } from '@atlaskit/primitives';
import SectionMessage from '@atlaskit/section-message';
import Spinner from '@atlaskit/spinner';
import { call, errorOf, type ApiError } from '../api';
import type { InsightsResponse } from '../types';

const percent = (part: number, whole: number) =>
  whole === 0 ? '–' : `${Math.round((part / whole) * 100)}%`;

const num = (key: string, value: number) => ({ key: value, content: <Text>{value}</Text> });

/**
 * No column sorting or pagination: both render Atlaskit icons from inside DynamicTable, and the
 * production bundle hands those CommonJS icons over as module objects (React error #130, the
 * same problem as src/icons.ts). The rows come sorted most first from getInsights.
 *
 * Readiness insights (US7, T092): which request types and checks flag most often in the last
 * 30 days, so legal ops can fix the intake form. Never broken down by person (FR-071).
 */
export function InsightsTab() {
  const [data, setData] = useState<InsightsResponse | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await call<InsightsResponse>('getInsights'));
      setError(null);
    } catch (e) {
      setError(errorOf(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (!data && loading) return <Spinner label="Loading insights" />;
  if (!data) {
    return (
      <SectionMessage appearance="error" title="Could not load insights">
        <Text as="p">{error?.message}</Text>
      </SectionMessage>
    );
  }

  const empty = data.byRequestType.length === 0;
  return (
    <Stack space="space.300">
      <Inline spread="space-between" alignBlock="center">
        <Text color="color.text.subtle">
          Last {data.days} days ({data.from} to {data.to}). Counts by request type and check only,
          never by person. Includes checks run from the panel and the automatic check at handoff;
          questions asked to the Rovo agent are not saved, so they are not counted.
        </Text>
        <Button onClick={() => void load()} isLoading={loading}>
          Refresh
        </Button>
      </Inline>
      {error && (
        <SectionMessage appearance="error">
          <Text as="p">{error.message}</Text>
        </SectionMessage>
      )}

      {empty ? (
        <SectionMessage appearance="information" title="No checks in the last 30 days">
          <Text as="p">
            Counts appear here once checks run on requests, from the panel or automatically at
            handoff.
          </Text>
        </SectionMessage>
      ) : (
        <>
          <CaughtHeadline data={data} />

          <Stack space="space.100">
            <Heading size="small" as="h2">
              By request type
            </Heading>
            <DynamicTable
              label="Checks run by request type"
              head={{
                cells: [
                  { key: 'name', content: 'Request type' },
                  { key: 'runs', content: 'Checks run' },
                  { key: 'flagged', content: 'Needed attention' },
                  { key: 'share', content: 'Share' },
                  { key: 'caught', content: 'Caught incomplete at first check' },
                ],
              }}
              rows={data.byRequestType.map((t) => ({
                key: t.id,
                cells: [
                  { key: t.name, content: <Text>{t.name}</Text> },
                  num('runs', t.runs),
                  num('flagged', t.flagged),
                  {
                    key: t.runs === 0 ? -1 : t.flagged / t.runs,
                    content: <Text>{percent(t.flagged, t.runs)}</Text>,
                  },
                  {
                    key: t.firstChecks === 0 ? -1 : t.caughtFirstTime / t.firstChecks,
                    content: (
                      <Text>
                        {t.firstChecks === 0
                          ? '–'
                          : `${percent(t.caughtFirstTime, t.firstChecks)} (${t.caughtFirstTime} of ${t.firstChecks})`}
                      </Text>
                    ),
                  },
                ],
              }))}
            />
            <Text size="small" color="color.text.subtle">
              Caught incomplete at first check: of the requests first checked in these 30 days, the
              share that still needed something at that first check. It should fall as the request
              form asks for the right things.
            </Text>
          </Stack>

          <Stack space="space.100">
            <Heading size="small" as="h2">
              By check
            </Heading>
            <Text color="color.text.subtle">
              How often each check flagged, including flags a reviewer later overrode. Checks that
              flag often are a sign the intake form could ask for that item up front.
            </Text>
            <DynamicTable
              label="Flags by check"
              head={{
                cells: [
                  { key: 'title', content: 'Check' },
                  { key: 'type', content: 'Request type' },
                  { key: 'flags', content: 'Flagged' },
                  { key: 'runs', content: 'Checks run' },
                  { key: 'share', content: 'Share' },
                ],
              }}
              rows={data.byCheck.map((c) => ({
                key: `${c.requestTypeId}/${c.checkId}`,
                cells: [
                  { key: c.title, content: <Text>{c.title}</Text> },
                  { key: c.requestTypeName, content: <Text>{c.requestTypeName}</Text> },
                  num('flags', c.flags),
                  num('runs', c.runs),
                  {
                    key: c.runs === 0 ? -1 : c.flags / c.runs,
                    content: <Text>{percent(c.flags, c.runs)}</Text>,
                  },
                ],
              }))}
            />
          </Stack>
        </>
      )}
    </Stack>
  );
}

/**
 * FR-090: the page's headline. The share of requests that needed attention at their first check,
 * on this site only: Scrutineer has no figures from other sites and never claims any.
 */
function CaughtHeadline({ data }: { data: InsightsResponse }) {
  const { caught, firstChecks } = data.caughtAtFirstCheck;
  return (
    <Stack space="space.050">
      <Heading size="small" as="h2">
        Caught incomplete at first check
      </Heading>
      {firstChecks === 0 ? (
        <Text color="color.text.subtle">
          No request had its first check in these 30 days, so there is no figure yet.
        </Text>
      ) : (
        <>
          <Heading size="large" as="div">
            {percent(caught, firstChecks)}
          </Heading>
          <Text>
            {caught} of {firstChecks} {firstChecks === 1 ? 'request' : 'requests'} first checked on this
            site in these 30 days still needed something before a lawyer could start. Each was caught
            before review instead of during it.
          </Text>
        </>
      )}
    </Stack>
  );
}
