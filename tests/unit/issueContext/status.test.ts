/** The readiness lozenge in the issue's right-hand column. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@forge/kvs', () => ({ kvs: {} }));
vi.mock('@forge/api', () => ({ default: {}, route: () => '' }));

import { readinessStatus, statusFor } from '../../../src/issueContext/status';
import { READINESS_PROPERTY } from '../../../src/service/runCheck';
import { fakePorts } from '../service/fakePorts';

const payload = (projectKey = 'CLSD') => ({
  extension: { issue: { id: '10012' }, project: { key: projectKey } },
});
const checkedAt = '2026-12-08T04:17:46+00:00';

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('statusFor', () => {
  it('shows Ready for review in green', () => {
    expect(statusFor({ state: 'ready', flags: 0, checkedAt }, true)).toEqual({
      status: { type: 'lozenge', value: { label: 'Ready for review', type: 'success' } },
    });
  });

  it('shows the flag count in yellow', () => {
    expect(statusFor({ state: 'attention', flags: 3, checkedAt }, true)).toEqual({
      status: { type: 'lozenge', value: { label: '3 flags', type: 'moved' } },
    });
    expect(statusFor({ state: 'attention', flags: 1, checkedAt }, true).status?.value.label).toBe('1 flag');
  });

  it('shows Not checked only inside the project', () => {
    expect(statusFor(null, true).status?.value.label).toBe('Not checked');
    expect(statusFor(null, false)).toEqual({});
  });

  it('shows nothing when the request type has no definition', () => {
    expect(statusFor({ state: 'no-definition', flags: 0, checkedAt }, true)).toEqual({});
  });
});

describe('readinessStatus', () => {
  it('reads the stored summary as the app, running no check', async () => {
    const { ports } = await fakePorts({
      properties: { [READINESS_PROPERTY]: { state: 'attention', flags: 2, checkedAt } },
    });
    const out = await readinessStatus(payload(), ports);
    expect(out.status?.value.label).toBe('2 flags');
    expect(ports.getIssueProperty).toHaveBeenCalledWith('10012', READINESS_PROPERTY, 'app');
    expect(ports.getIssue).not.toHaveBeenCalled();
  });

  it('shows Not checked for a request in the project with no stored result', async () => {
    const { ports } = await fakePorts();
    expect((await readinessStatus(payload(), ports)).status?.value.label).toBe('Not checked');
    expect(await readinessStatus(payload('HR'), ports)).toEqual({});
  });

  it('ignores a malformed property', async () => {
    const { ports } = await fakePorts({ properties: { [READINESS_PROPERTY]: 'odd' } });
    expect((await readinessStatus(payload(), ports)).status?.value.label).toBe('Not checked');
  });

  it('shows nothing before setup, for a bad payload, or when Jira fails', async () => {
    const { ports: unset } = await fakePorts({ settings: null });
    expect(await readinessStatus(payload(), unset)).toEqual({});
    const { ports } = await fakePorts();
    expect(await readinessStatus({}, ports)).toEqual({});
    ports.getIssueProperty.mockRejectedValueOnce(new Error('down'));
    expect(await readinessStatus(payload(), ports)).toEqual({});
  });
});
