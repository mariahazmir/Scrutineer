/** Context checks (User Story 8, FR-073..FR-081). */
import { describe, expect, it } from 'vitest';
import { approverAuthority } from '../../../src/engine/checks/approverAuthority';
import { assetRecord } from '../../../src/engine/checks/assetRecord';
import { counterpartyHistory } from '../../../src/engine/checks/counterpartyHistory';
import { PRIVACY_REASON } from '../../../src/engine/checks/documents';
import { amountsIn, fieldInDraft } from '../../../src/engine/checks/fieldInDraft';
import { linkedWorkActive } from '../../../src/engine/checks/linkedWorkActive';
import { otherDealNames } from '../../../src/engine/checks/otherDealNames';
import { playbookCurrent } from '../../../src/engine/checks/playbookCurrent';
import { priorRequest } from '../../../src/engine/checks/priorRequest';
import type { DocumentText, IssueSnapshot, OtherRequest, SnapshotContext } from '../../../src/engine/types';
import { attachment, config, ctx } from './checkHarness';

const CP = 'customfield_10169';
const VALUE = 'customfield_10840';

function doc(paragraphs: string[], filename = 'Draft_v3.docx'): DocumentText {
  return { attachmentId: filename, filename, paragraphs };
}

function request(overrides: Partial<OtherRequest>): OtherRequest {
  return {
    key: 'CLSD-2',
    counterparty: 'Acme Ltd',
    requestTypeId: '130',
    requestTypeName: 'NDA',
    statusName: 'Done',
    statusCategory: 'done',
    resolution: 'Done',
    resolvedOn: '2026-11-01',
    createdOn: '2026-10-20',
    ...overrides,
  };
}

function snap(context: SnapshotContext, extra: Partial<IssueSnapshot> = {}) {
  return ctx({
    issueKey: 'CLSD-9',
    fields: { [CP]: 'Acme Ltd', [VALUE]: 120000 },
    attachments: [attachment('Draft_v3.docx')],
    context,
    ...extra,
  });
}

describe('otherDealNames (FR-073)', () => {
  const check = config('otherDealNames', { counterpartyFieldId: CP });
  const others = [
    request({ key: 'CLSD-7', counterparty: 'Globex Corporation' }),
    request({ key: 'CLSD-3', counterparty: 'Acme' }), // part of our own name: ignored
    request({ key: 'CLSD-4', counterparty: 'Ion' }), // too short: ignored
    request({ key: 'CLSD-9', counterparty: 'Initech' }), // this request: ignored
  ];

  it('flags another deal\'s counterparty with file, paragraph and request key', () => {
    const r = otherDealNames(
      check,
      snap({ otherRequests: others }, {
        documents: [doc(['Agreement between Acme Ltd and', 'Globex Corporation, the Supplier.', 'Ion channels. Initech.'])],
      }),
    );
    expect(r.outcome).toBe('flag');
    expect(r.reason).toContain('"Globex Corporation", the counterparty on CLSD-7');
    expect(r.evidence).toBe('"Globex Corporation" in Draft_v3.docx ¶2 (CLSD-7)');
  });

  it('matches whole words only and passes a clean draft', () => {
    const r = otherDealNames(
      check,
      snap({ otherRequests: [request({ key: 'CLSD-7', counterparty: 'Globex' })] }, {
        documents: [doc(['Between Acme Ltd and the Globexian Society.'])],
      }),
    );
    expect(r.outcome).toBe('pass');
  });

  it('is N/A in privacy mode and Could not verify without the project search', () => {
    expect(otherDealNames(check, snap({ otherRequests: others }, { documents: null })).reason).toBe(PRIVACY_REASON);
    const r = otherDealNames(check, snap({ otherRequests: null }, { documents: [doc(['x'])] }));
    expect(r.outcome).toBe('flag');
    expect(r.reason).toMatch(/^Could not verify:/);
  });
});

describe('amountsIn', () => {
  it('reads separators, currency and k/m suffixes, and skips years and clause numbers', () => {
    const values = amountsIn('Fees of $120,000.00 (USD 120 000) or 120k, from 2026, clause 12, 1.5m cap.', 1).map((a) => a.value);
    expect(values).toEqual([120000, 120000, 120000, 1500000]);
  });
});

describe('fieldInDraft (FR-074)', () => {
  const amount = config('fieldInDraft', { fieldId: VALUE, fieldName: 'Contract value', match: 'amount' });
  const text = config('fieldInDraft', { fieldId: 'customfield_gov', fieldName: 'Governing law', match: 'text' });

  it('passes when the amount appears in any format', () => {
    const r = fieldInDraft(amount, snap({}, { documents: [doc(['Total fees: USD 120,000.'])] }));
    expect(r.outcome).toBe('pass');
    expect(r.evidence).toBe('"USD 120,000" in Draft_v3.docx ¶1');
  });

  it('flags a different amount and quotes what the draft says', () => {
    const r = fieldInDraft(amount, snap({}, { documents: [doc(['Fees: $150,000.', 'Cap: $150,000.', 'Deposit $5,000.'])] }));
    expect(r.outcome).toBe('flag');
    expect(r.reason).toBe(
      'The request says Contract value is 120,000, but Draft_v3.docx, the newest draft, mentions 150,000 and 5,000 instead.',
    );
  });

  it('compares text fields by normalised name', () => {
    const fields = { [CP]: 'Acme Ltd', customfield_gov: 'England and Wales' };
    expect(fieldInDraft(text, snap({}, { fields, documents: [doc(['Governed by the laws of England and Wales.'])] })).outcome).toBe('pass');
    expect(fieldInDraft(text, snap({}, { fields, documents: [doc(['Governed by the laws of Singapore.'])] })).outcome).toBe('flag');
  });

  it('is N/A when the field is empty', () => {
    expect(fieldInDraft(amount, snap({}, { fields: {}, documents: [doc(['x'])] })).outcome).toBe('na');
  });
});

describe('priorRequest (FR-075)', () => {
  const check = config('priorRequest', { counterpartyFieldId: CP, requestTypeId: '130', requestTypeName: 'NDA' });

  it('passes with a resolved request of that type for the same counterparty', () => {
    const r = priorRequest(check, snap({ otherRequests: [request({ counterparty: 'ACME Ltd.' })] }));
    expect(r.outcome).toBe('pass');
    expect(r.evidence).toBe('CLSD-2');
  });

  it("flags when the only one was declined or is still open, and says so", () => {
    const r = priorRequest(
      check,
      snap({
        otherRequests: [
          request({ key: 'CLSD-2', resolution: 'Declined', resolvedOn: '2026-11-02' }),
          request({ key: 'CLSD-5', statusCategory: 'indeterminate', statusName: 'In Review', resolution: null, resolvedOn: null, createdOn: '2026-12-01' }),
          request({ key: 'CLSD-8', counterparty: 'Globex Corporation' }),
        ],
      }),
    );
    expect(r.outcome).toBe('flag');
    expect(r.reason).toBe(
      'No resolved NDA request for Acme Ltd was found in the project. CLSD-5 is open (In Review) and CLSD-2 is Declined on 2026-11-02.',
    );
  });

  it('does not count a request closed as Cancelled with no resolution', () => {
    const r = priorRequest(check, snap({ otherRequests: [request({ statusName: 'Cancelled', resolution: null })] }));
    expect(r.outcome).toBe('flag');
  });

  it('honours withinDays', () => {
    const recent = config('priorRequest', { counterpartyFieldId: CP, requestTypeId: '130', requestTypeName: 'NDA', withinDays: 30 });
    expect(priorRequest(recent, snap({ otherRequests: [request({ resolvedOn: '2026-10-01' })] })).outcome).toBe('flag');
    expect(priorRequest(recent, snap({ otherRequests: [request({ resolvedOn: '2026-11-20' })] })).outcome).toBe('pass');
  });
});

describe('counterpartyHistory (FR-076)', () => {
  const check = config('counterpartyHistory', { counterpartyFieldId: CP });

  it('lists up to three, newest first, as information', () => {
    const r = counterpartyHistory(
      check,
      snap({
        otherRequests: [
          request({ key: 'CLSD-2', createdOn: '2026-01-01' }),
          request({ key: 'CLSD-3', createdOn: '2026-03-01', requestTypeName: 'Vendor agreement', resolution: 'Declined', resolvedOn: '2026-03-09' }),
          request({ key: 'CLSD-4', createdOn: '2026-02-01' }),
          request({ key: 'CLSD-5', createdOn: '2025-02-01' }),
        ],
      }),
    );
    expect(r.info).toBe(true);
    expect(r.reason).toBe(
      '4 other requests with Acme Ltd: CLSD-3 Vendor agreement, Declined on 2026-03-09; CLSD-4 NDA, Done on 2026-11-01; CLSD-2 NDA, Done on 2026-11-01 (+1 more).',
    );
  });
});

describe('linkedWorkActive (FR-077)', () => {
  const check = config('linkedWorkActive', {});
  const link = { key: 'PROJ-4', summary: 'Launch in Malaysia', linkType: 'relates to', statusName: 'Closed', statusCategory: 'done' };

  it("flags linked work resolved as Won't Do", () => {
    const r = linkedWorkActive(check, snap({ linkedIssues: [{ ...link, resolution: "Won't Do" }] }));
    expect(r.outcome).toBe('flag');
    expect(r.reason).toBe(
      `PROJ-4 ("Launch in Malaysia"), which this request relates to, was closed as Won't Do. Confirm this request is still needed.`,
    );
  });

  it('counts a done status named Rejected when the workflow sets no resolution', () => {
    const r = linkedWorkActive(check, snap({ linkedIssues: [{ ...link, statusName: 'Rejected', resolution: null }] }));
    expect(r.outcome).toBe('flag');
    expect(r.evidence).toBe('PROJ-4: Rejected');
  });

  it('passes finished work and is N/A with no links', () => {
    expect(linkedWorkActive(check, snap({ linkedIssues: [{ ...link, resolution: 'Done' }] })).outcome).toBe('pass');
    expect(linkedWorkActive(check, snap({ linkedIssues: [] })).outcome).toBe('na');
  });
});

describe('approverAuthority (FR-078)', () => {
  const check = config('approverAuthority', { source: 'field', fieldId: 'customfield_10841', groupName: 'finance-approvers' });
  const actor = { accountId: 'u-1', displayName: 'Dana Lee', via: 'field' as const, at: '2026-12-05T10:00:00.000+0800', inGroup: true };

  it('flags an approval recorded by the requester', () => {
    const r = approverAuthority(check, snap({ reporterAccountId: 'u-1', approvalActors: { check: [actor] } }));
    expect(r.outcome).toBe('flag');
    expect(r.reason).toBe('Dana Lee, who raised this request, recorded the approval on 2026-12-05.');
  });

  it('flags someone outside the group and passes a group member', () => {
    expect(approverAuthority(check, snap({ reporterAccountId: 'u-2', approvalActors: { check: [{ ...actor, inGroup: false }] } })).reason).toContain(
      'not in the finance-approvers group',
    );
    expect(approverAuthority(check, snap({ reporterAccountId: 'u-2', approvalActors: { check: [actor] } })).outcome).toBe('pass');
  });

  it('is N/A with no approval and Could not verify when unread', () => {
    expect(approverAuthority(check, snap({ approvalActors: { check: [] } })).outcome).toBe('na');
    expect(approverAuthority(check, snap({ approvalActors: { check: null } })).reason).toMatch(/^Could not verify/);
  });
});

describe('playbookCurrent (FR-079)', () => {
  const url = 'https://x.atlassian.net/wiki/spaces/LEG/pages/1';
  const check = config('playbookCurrent', { pageUrl: url });
  const page = { url, found: true, title: 'Vendor playbook', lastEditedBy: 'Sam Ortiz' };
  const run = (lastEdited: string) => {
    const c = snap({ playbookPages: [{ ...page, lastEdited }] });
    return playbookCurrent(check, { ...c, definitionUpdatedAt: '2026-12-01T09:00:00.000Z' });
  };

  it('notes, as information, a playbook edited after the rules were saved', () => {
    const r = run('2026-12-07T09:00:00.000Z');
    expect(r).toMatchObject({ outcome: 'flag', info: true });
    expect(r.reason).toContain('"Vendor playbook" was edited on 2026-12-07 by Sam Ortiz');
  });

  it('passes when the rules are newer', () => {
    expect(run('2026-11-07T09:00:00.000Z').outcome).toBe('pass');
  });

  it('says Scrutineer is not installed on Confluence, as information (FR-088)', () => {
    const c = snap({ playbookPages: [{ url, found: false }] }, { unavailable: ['confluenceNotInstalled'] });
    const r = playbookCurrent(check, { ...c, definitionUpdatedAt: '2026-12-01T09:00:00.000Z' });
    expect(r).toMatchObject({ outcome: 'na', info: true });
    expect(r.reason).toContain("Scrutineer isn't installed on Confluence on this site");
    expect(r.reason).toContain('setup guide');
  });
});

describe('assetRecord (FR-080)', () => {
  const check = config('assetRecord', {
    counterpartyFieldId: CP,
    objectTypeName: 'Vendor',
    statusAttribute: 'Status',
    okStatuses: ['Approved'],
    expiryAttribute: 'Review expires',
  });
  const record = { objectKey: 'VEN-12', label: 'Acme Ltd', attributes: { Status: 'Approved', 'Review expires': '2027-03-01' } };

  it('passes an approved, current vendor', () => {
    expect(assetRecord(check, snap({ assetRecords: { check: [record] } })).outcome).toBe('pass');
  });

  it('is N/A when the site has no Assets (FR-080)', () => {
    expect(assetRecord(check, snap({}, { unavailable: ['assetsAbsent'] }))).toEqual({
      outcome: 'na',
      reason: "Assets isn't available on this site.",
    });
  });

  it('says Could not verify and names the Users role when Assets cannot be read (FR-080)', () => {
    const r = assetRecord(check, snap({ assetRecords: { check: null } }, { unavailable: ['assetsNoAccess'] }));
    expect(r.outcome).toBe('flag');
    expect(r.reason).toMatch(/^Could not verify: Scrutineer cannot read the Vendor list in Assets/);
    expect(r.reason).toContain('Users role on that object schema');
  });

  it('flags a missing, unapproved or expired vendor', () => {
    expect(assetRecord(check, snap({ assetRecords: { check: [] } })).reason).toBe('Acme Ltd is not in the Vendor list in Assets.');
    expect(assetRecord(check, snap({ assetRecords: { check: [{ ...record, attributes: { ...record.attributes, Status: 'Suspended' } }] } })).reason).toBe(
      'VEN-12 Acme Ltd: Status is "Suspended", not "Approved".',
    );
    expect(assetRecord(check, snap({ assetRecords: { check: [{ ...record, attributes: { ...record.attributes, 'Review expires': '2026-06-30' } }] } })).reason).toBe(
      'VEN-12 Acme Ltd: Review expires was 2026-06-30, which has passed.',
    );
  });
});

describe('other requests named in a result (FR-083)', () => {
  const ANOTHER = 'another request in this project';

  /** The version without details names none of the given keys or texts. */
  function expectHidden(text: string | undefined, secrets: string[]) {
    for (const secret of secrets) expect(text ?? '').not.toContain(secret);
  }

  it('otherDealNames records the deal it names and a version without it', () => {
    const r = otherDealNames(
      config('otherDealNames', { counterpartyFieldId: CP }),
      snap({ otherRequests: [request({ key: 'CLSD-7', counterparty: 'Globex Corporation' })] }, {
        documents: [doc(['Agreement between Acme Ltd and', 'Globex Corporation, the Supplier.'])],
      }),
    );
    expect(r.refs).toEqual([{ key: 'CLSD-7', detail: 'Globex Corporation' }]);
    expect(r.redacted?.reason).toBe(
      `Draft_v3.docx mentions the counterparty of ${ANOTHER}. It may have been copied from that deal.`,
    );
    expect(r.redacted?.evidence).toBe('Draft_v3.docx ¶2');
    expectHidden(r.redacted?.reason, ['CLSD-7', 'Globex']);
  });

  it('otherDealNames counts several deals without naming them', () => {
    const r = otherDealNames(
      config('otherDealNames', { counterpartyFieldId: CP }),
      snap({
        otherRequests: [
          request({ key: 'CLSD-7', counterparty: 'Globex Corporation' }),
          request({ key: 'CLSD-8', counterparty: 'Initech Systems' }),
        ],
      }, { documents: [doc(['Globex Corporation and Initech Systems'])] }),
    );
    expect(r.refs?.map((x) => x.key)).toEqual(['CLSD-7', 'CLSD-8']);
    expect(r.redacted?.reason).toBe(
      'Draft_v3.docx mentions the counterparties of 2 other requests in this project. It may have been copied from those deals.',
    );
  });

  it('priorRequest names the request that passed it, and the ones that did not count', () => {
    const check = config('priorRequest', { counterpartyFieldId: CP, requestTypeId: '130', requestTypeName: 'NDA' });
    const pass = priorRequest(check, snap({ otherRequests: [request({})] }));
    expect(pass.refs).toEqual([{ key: 'CLSD-2', detail: 'Acme Ltd' }]);
    expect(pass.redacted).toEqual({ reason: `Acme Ltd has a resolved NDA request: ${ANOTHER}.` });

    const flag = priorRequest(check, snap({ otherRequests: [request({ resolution: 'Declined' }), request({ key: 'CLSD-5', resolution: 'Duplicate' })] }));
    expect(flag.refs?.map((x) => x.key)).toEqual(['CLSD-5', 'CLSD-2']); // in the order the reason names them
    expect(flag.redacted?.reason).toBe(
      'No resolved NDA request for Acme Ltd was found in the project. 2 other NDA requests for Acme Ltd did not count.',
    );
    expectHidden(flag.redacted?.reason, ['CLSD-2', 'CLSD-5']);
  });

  it('counterpartyHistory gives a count without keys', () => {
    const r = counterpartyHistory(
      config('counterpartyHistory', { counterpartyFieldId: CP }),
      snap({ otherRequests: [request({ key: 'CLSD-2', createdOn: '2026-01-01' }), request({ key: 'CLSD-3', createdOn: '2026-02-01' })] }),
    );
    expect(r.refs?.map((x) => x.key)).toEqual(['CLSD-3', 'CLSD-2']); // newest first, as shown
    expect(r.redacted).toEqual({ reason: '2 other requests with Acme Ltd in this project.' });
  });

  it('linkedWorkActive names the linked issue and its summary, and the version without them keeps the resolution', () => {
    const link = { key: 'PROJ-4', summary: 'Launch in Malaysia', linkType: 'relates to', statusName: 'Closed', statusCategory: 'done', resolution: "Won't Do" };
    const r = linkedWorkActive(config('linkedWorkActive', {}), snap({ linkedIssues: [link] }));
    expect(r.refs).toEqual([{ key: 'PROJ-4', detail: 'Launch in Malaysia' }]);
    expect(r.redacted).toEqual({
      reason: "Work linked to this request was closed as Won't Do. Confirm this request is still needed.",
      evidence: "Won't Do",
    });
  });

  it('results that name no other request carry no refs', () => {
    const clean = otherDealNames(
      config('otherDealNames', { counterpartyFieldId: CP }),
      snap({ otherRequests: [request({ key: 'CLSD-7', counterparty: 'Globex Corporation' })] }, { documents: [doc(['Acme Ltd only.'])] }),
    );
    expect(clean.refs).toBeUndefined();
    expect(clean.redacted).toBeUndefined();
    const none = priorRequest(
      config('priorRequest', { counterpartyFieldId: CP, requestTypeId: '130', requestTypeName: 'NDA' }),
      snap({ otherRequests: [] }),
    );
    expect(none.refs).toBeUndefined();
  });
});
