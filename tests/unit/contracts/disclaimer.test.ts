/** T129: one disclaimer everywhere (FR-086) and the portal's wording (FR-087). */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@forge/kvs', () => ({ kvs: {} }));
vi.mock('@forge/api', () => ({ default: {}, route: () => '' }));

import { DISCLAIMER, portalAsOf } from '../../../src/contracts/disclaimer';
import { ROVO_DISCLAIMER } from '../../../src/contracts/rovo';
import { formatInternalComment } from '../../../src/service/format';
import { runAutomationCheck } from '../../../src/automation/action';
import { stillNeeded } from '../../../src/portal/stillNeeded';
import { fakePorts } from '../service/fakePorts';
import type { ReadinessResult } from '../../../src/engine/types';

const ROOT = resolve(__dirname, '../../..');

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist') continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files(path, out);
    else if (/\.(ts|tsx|jsx)$/.test(name)) out.push(path);
  }
  return out;
}

describe('one disclaimer (FR-086)', () => {
  it('is the agreed sentence', () => {
    expect(DISCLAIMER).toBe(
      'Scrutineer checks process steps only. It does not review legal content or give legal advice.',
    );
  });

  it('is what Rovo and MCP replies carry', () => {
    expect(ROVO_DISCLAIMER).toBe(DISCLAIMER);
  });

  it('ends the internal comment', () => {
    const result = { flagCount: 0, outcomes: [] } as unknown as ReadinessResult;
    expect(formatInternalComment(result).endsWith(DISCLAIMER)).toBe(true);
  });

  it('is in the Automation step output', async () => {
    const { ports } = await fakePorts({ requestTypeId: '99' });
    expect(await runAutomationCheck({ issueKey: 'CLSD-12' }, ports)).toMatchObject({ disclaimer: DISCLAIMER });
  });

  it('is returned to the customer portal', async () => {
    const { ports } = await fakePorts();
    const out = await stillNeeded({ extension: { request: { key: 'CLSD-12' } } }, ports);
    expect(out.disclaimer).toBe(DISCLAIMER);
  });

  it('is in every readiness gate message in manifest.yml', () => {
    const manifest = readFileSync(join(ROOT, 'manifest.yml'), 'utf8');
    const gate = manifest.slice(manifest.indexOf('jira:workflowValidator:'), manifest.indexOf('jira:adminPage:'));
    const expression = gate.slice(gate.indexOf('expression:'), gate.indexOf('errorMessage:'));
    // The three messages; shorter quoted strings are the property name and pieces of a message.
    const messages = [...expression.matchAll(/'([^']*)'/g)].map((m) => m[1]!).filter((m) => m.length >= 40);
    const errorMessage = /errorMessage: (.*)/.exec(gate)?.[1] ?? '';
    expect(messages).toHaveLength(3);
    for (const message of [...messages, errorMessage]) expect(message.endsWith(DISCLAIMER)).toBe(true);
  });

  it('is written out in no other source file', () => {
    const own = join(ROOT, 'src', 'contracts', 'disclaimer.ts');
    const sources = [...files(join(ROOT, 'src')), ...files(join(ROOT, 'ui'))].filter((f) => f !== own);
    const copies = sources.filter((f) => /process steps only/i.test(readFileSync(f, 'utf8')));
    expect(copies).toEqual([]);
  });
});

describe('portal wording (FR-087)', () => {
  it('says when Scrutineer last checked the paperwork', () => {
    expect(portalAsOf('13 Dec 2026')).toBe('As of 13 Dec 2026, when Scrutineer last checked the paperwork on this request.');
  });
});
