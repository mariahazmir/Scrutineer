/** T125: runs made as the app save and post no other request's details (FR-082). */
import { describe, expect, it, vi } from 'vitest';

vi.mock('@forge/kvs', () => ({ kvs: {} }));
vi.mock('@forge/api', () => ({ default: {}, route: () => '' }));

import type { CheckConfig, LinkedIssue, OtherRequest } from '../../../src/engine/types';
import { formatInternalComment } from '../../../src/service/format';
import { withoutOtherRequests } from '../../../src/service/redact';
import { runCheck } from '../../../src/service/runCheck';
import { makeDefinition } from '../engine/builders';
import { config } from '../engine/checkHarness';
import { fakePorts } from './fakePorts';

const CP = 'customfield_10169';
const history = config('counterpartyHistory', { counterpartyFieldId: CP }, 'history') as CheckConfig;
const links = config('linkedWorkActive', {}, 'links') as CheckConfig;

const earlier: OtherRequest = {
  key: 'CLSD-2',
  counterparty: 'Acme Ltd',
  requestTypeId: '130',
  requestTypeName: 'NDA',
  statusName: 'Declined',
  statusCategory: 'done',
  resolution: 'Declined',
  resolvedOn: '2026-11-02',
  createdOn: '2026-10-20',
};
const rejected: LinkedIssue = {
  key: 'PROC-126',
  summary: 'Onboard Acme Ltd as a data supplier',
  linkType: 'relates to',
  statusName: 'Rejected',
  statusCategory: 'done',
  resolution: null,
};
const SECRETS = ['CLSD-2', 'PROC-126', 'Onboard Acme'];

async function check(as: 'app' | 'user') {
  const { ports, store } = await fakePorts({
    definition: makeDefinition([history, links]),
    issue: { fields: { [CP]: 'Acme Ltd' } },
    otherRequests: [earlier],
    linkedIssues: [rejected],
  });
  const { result } = await runCheck({ issueId: '10012', trigger: as === 'app' ? 'auto' : 'manual', as, persist: true }, ports);
  return { result, stored: await store.getResult('10012'), history: await store.getHistory('10012') };
}

describe('runs made as the app (FR-082)', () => {
  it('save, return and post only the version without other requests', async () => {
    const { result, stored, history } = await check('app');
    for (const text of [JSON.stringify(result), JSON.stringify(stored), JSON.stringify(history), formatInternalComment(result)]) {
      for (const secret of SECRETS) expect(text).not.toContain(secret);
    }
    const [hist, link] = result.outcomes;
    expect(hist?.reason).toBe('1 other request with Acme Ltd in this project.');
    expect(link?.reason).toBe('Work linked to this request was closed as Rejected. Confirm this request is still needed.');
    expect(link?.evidence).toBe('Rejected');
    expect(link).not.toHaveProperty('refs');
    expect(link).not.toHaveProperty('redacted');
  });

  it('keep the outcome itself unchanged', async () => {
    const app = await check('app');
    const user = await check('user');
    expect(app.result.outcomes.map((o) => o.outcome)).toEqual(user.result.outcomes.map((o) => o.outcome));
    expect(app.result.flagCount).toBe(user.result.flagCount);
  });

  it('runs as the user keep the details and the record of what they name', async () => {
    const { result } = await check('user');
    const link = result.outcomes[1];
    expect(link?.reason).toContain('PROC-126');
    expect(link?.refs).toEqual([{ key: 'PROC-126', detail: 'Onboard Acme Ltd as a data supplier' }]);
    expect(formatInternalComment(result)).toContain('PROC-126');
  });
});

describe('withoutOtherRequests', () => {
  it('drops evidence the version without details does not have, and leaves other outcomes alone', async () => {
    const { result } = await check('user');
    const plain = { ...result.outcomes[0]!, checkId: 'plain', reason: 'Nothing named.', refs: undefined, redacted: undefined };
    delete plain.refs;
    delete plain.redacted;
    const out = withoutOtherRequests({ ...result, outcomes: [...result.outcomes, plain] });
    expect(out.outcomes[0]).not.toHaveProperty('evidence'); // history's evidence was the keys
    expect(out.outcomes[2]).toEqual(plain);
    expect(result.outcomes[0]?.reason).toContain('CLSD-2'); // input not mutated
  });
});
