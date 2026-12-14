/** T117: reading context for the context checks (User Story 8). */
import { describe, expect, it, vi } from 'vitest';

vi.mock('@forge/kvs', () => ({ kvs: {} }));
vi.mock('@forge/api', () => ({ default: {}, route: () => '' }));

import type { CheckConfig } from '../../../src/engine/types';
import { buildSnapshot } from '../../../src/service/snapshot';
import { validateDefinition } from '../../../src/engine/validate';
import { makeDefinition } from '../engine/builders';
import { config } from '../engine/checkHarness';
import { fakePorts, SETTINGS } from './fakePorts';

const CP = 'customfield_10169';
const FIN = 'customfield_10841';
const NOW = new Date('2026-12-10T02:00:00.000Z');
const PAGE = 'https://one-atlas-antp.atlassian.net/wiki/spaces/LEG/pages/98305/Vendor+playbook';

const history = config('counterpartyHistory', { counterpartyFieldId: CP }, 'history') as CheckConfig;
const links = config('linkedWorkActive', {}, 'links') as CheckConfig;
const approver = config('approverAuthority', { source: 'field', fieldId: FIN, approvedValues: ['Approved'], groupName: 'Finance' }, 'approver') as CheckConfig;
const playbook = config('playbookCurrent', { pageUrl: PAGE }, 'playbook') as CheckConfig;
const vendor = config('assetRecord', { counterpartyFieldId: CP, objectTypeName: 'Vendor' }, 'vendor') as CheckConfig;

async function run(checks: CheckConfig[], options: Parameters<typeof fakePorts>[0] = {}) {
  const { ports } = await fakePorts({
    definition: makeDefinition(checks),
    issue: { fields: { [CP]: 'Acme Ltd', [FIN]: { value: 'Approved' } } },
    ...options,
  });
  const { snapshot } = await buildSnapshot('10012', SETTINGS, 'user', ports, NOW);
  return { snapshot, ports };
}

describe('readContext', () => {
  it('reads nothing extra when no context check is enabled', async () => {
    const { snapshot, ports } = await run([config('requiredField', { fieldId: CP, fieldName: 'Counterparty' }) as CheckConfig]);
    expect(snapshot.context).toBeUndefined();
    expect(ports.searchCounterpartyRequests).not.toHaveBeenCalled();
    expect(snapshot.dataRead).toEqual(['fields', 'attachmentMeta']);
  });

  it('searches the project by the counterparty field, as the caller', async () => {
    const { snapshot, ports } = await run([history], { otherRequests: [] });
    expect(ports.searchCounterpartyRequests).toHaveBeenCalledWith('CLSD', CP, 'user');
    expect(snapshot.context?.otherRequests).toEqual([]);
    expect(snapshot.dataRead).toContain('otherRequests');
  });

  it('turns a failed source into null and still reads the others', async () => {
    const { snapshot } = await run([history, links], {
      otherRequests: 'fail',
      linkedIssues: [{ key: 'PROJ-4', summary: 'x', linkType: 'relates to', statusName: 'Done', statusCategory: 'done', resolution: 'Done' }],
    });
    expect(snapshot.context?.otherRequests).toBeNull();
    expect(snapshot.context?.linkedIssues).toHaveLength(1);
  });

  it('finds who last set the approval field to an approved value, and their groups', async () => {
    const { snapshot } = await run([approver], {
      reporter: { accountId: 'req', displayName: 'Riley', at: '2026-12-01T09:00:00.000+0800' },
      fieldChanges: [
        { accountId: 'a', displayName: 'Ana', at: '2026-12-02T09:00:00.000+0800', to: 'Approved' },
        { accountId: 'b', displayName: 'Ben', at: '2026-12-03T09:00:00.000+0800', to: 'Pending' },
        { accountId: 'req', displayName: 'Riley', at: '2026-12-04T09:00:00.000+0800', to: 'Approved' },
      ],
      groups: { req: ['jira-users'] },
    });
    expect(snapshot.context?.reporterAccountId).toBe('req');
    expect(snapshot.context?.approvalActors?.approver).toEqual([
      { accountId: 'req', displayName: 'Riley', at: '2026-12-04T09:00:00.000+0800', via: 'field', inGroup: false },
    ]);
  });

  it('records no approver when the field is not approved now', async () => {
    const { snapshot } = await run([approver], { issue: { fields: { [CP]: 'Acme Ltd', [FIN]: { value: 'Pending' } } } });
    expect(snapshot.context?.approvalActors?.approver).toEqual([]);
  });

  it('reads the playbook page version and its editor\'s name', async () => {
    const { snapshot } = await run([playbook], {
      pageVersions: { '98305': { title: 'Vendor playbook', lastEdited: '2026-12-07T01:00:00.000Z', authorId: 'u9' } },
      names: { u9: 'Sam Ortiz' },
    });
    expect(snapshot.context?.playbookPages).toEqual([
      { url: PAGE, found: true, title: 'Vendor playbook', lastEdited: '2026-12-07T01:00:00.000Z', lastEditedBy: 'Sam Ortiz' },
    ]);
  });

  it('looks the counterparty up in Assets, and gives null when Assets fails', async () => {
    const ok = await run([vendor], { assets: [{ objectKey: 'VEN-1', label: 'Acme Ltd', attributes: {} }] });
    expect(ok.ports.findAssets).toHaveBeenCalledWith('Vendor', 'Acme Ltd', 'user');
    expect(ok.snapshot.context?.assetRecords?.vendor).toHaveLength(1);
    const failed = await run([vendor], { assets: 'fail' });
    expect(failed.snapshot.context?.assetRecords?.vendor).toBeNull();
    expect(failed.snapshot.unavailable).toBeUndefined();
  });

  it('notes a site without Assets, and does not list Assets as read (FR-080)', async () => {
    const { snapshot } = await run([vendor], { assets: 'absent' });
    expect(snapshot.unavailable).toEqual(['assetsAbsent']);
    expect(snapshot.dataRead).not.toContain('assets');
  });

  it('notes Assets the app cannot read (FR-080)', async () => {
    const { snapshot } = await run([vendor], { assets: 'noAccess' });
    expect(snapshot.unavailable).toEqual(['assetsNoAccess']);
    expect(snapshot.context?.assetRecords?.vendor).toBeNull();
  });

  it('notes that Scrutineer is not installed on Confluence, for the playbook and linked pages (FR-088)', async () => {
    const linkedPage = config('linkedPage', { minContentChars: 200 }, 'page') as CheckConfig;
    const { snapshot } = await run([playbook, linkedPage], {
      confluenceNotInstalled: true,
      remoteLinks: [{ url: PAGE, applicationType: 'com.atlassian.confluence', globalId: 'appId=1&pageId=98305' }],
    });
    expect(snapshot.unavailable).toEqual(['confluenceNotInstalled']);
    expect(snapshot.context?.playbookPages).toEqual([{ url: PAGE, found: false }]);
    expect(snapshot.linkedPages).toEqual([{ url: PAGE, found: false }]);
  });
});

describe('one counterparty field per definition', () => {
  it('is required on save', () => {
    const other = config('otherDealNames', { counterpartyFieldId: 'customfield_99' }, 'names') as CheckConfig;
    const details = validateDefinition(makeDefinition([history, other]));
    expect(details).toContainEqual({
      checkId: 'names',
      field: 'params.counterpartyFieldId',
      message: 'Use the same counterparty field in every check.',
    });
  });
});
