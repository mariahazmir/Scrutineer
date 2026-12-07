/** T078 and T081: document text and linked pages in the snapshot (research R8, R9). */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@forge/kvs', () => ({ kvs: {} }));
vi.mock('@forge/api', () => ({ default: {}, route: () => '' }));

import type { CheckConfig } from '../../../src/engine/types';
import {
  DOCX_MAX_BYTES,
  DOCX_MAX_FILES,
  buildSnapshot,
  confluencePageId,
} from '../../../src/service/snapshot';
import { makeDefinition } from '../engine/builders';
import { config } from '../engine/checkHarness';
import { fakePorts, SETTINGS } from './fakePorts';

const bytes = (name: string) =>
  new Uint8Array(readFileSync(join(__dirname, '../../fixtures/docs', name)));
const DRAFT = bytes('draft-with-vendor-placeholder.docx');
const NOW = new Date('2026-12-10T02:00:00.000Z');

const scan = config('placeholderScan', {}, 'placeholders') as CheckConfig;
const pageCheck = config('linkedPage', { minContentChars: 200 }, 'page') as CheckConfig;

function docx(id: string, day: number, size = 2000) {
  return {
    id,
    filename: `Draft_${id}.docx`,
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    size,
    created: `2026-12-0${day}T09:00:00.000+0800`,
  };
}

async function snapshotWith(
  checks: CheckConfig[],
  options: Parameters<typeof fakePorts>[0] = {},
  privacyMode = false,
) {
  const { ports } = await fakePorts({ definition: makeDefinition(checks), ...options });
  const { snapshot } = await buildSnapshot(
    '10012',
    { ...SETTINGS, privacyMode },
    'user',
    ports,
    NOW,
  );
  return { snapshot, ports };
}

describe('buildSnapshot: documents', () => {
  it('reads the .docx text as the caller and records documentText', async () => {
    const { snapshot, ports } = await snapshotWith([scan], {
      issue: { attachments: [docx('1', 1)] },
      files: { '1': DRAFT },
    });
    expect(ports.downloadAttachment).toHaveBeenCalledWith('1', 'user');
    expect(snapshot.documents).toEqual([
      expect.objectContaining({ attachmentId: '1', filename: 'Draft_1.docx' }),
    ]);
    expect(snapshot.documents?.[0]?.paragraphs).toContain('Notices go to [VENDOR] at its office.');
    expect(snapshot.dataRead).toContain('documentText');
  });

  it('ignores attachments that are not .docx', async () => {
    const pdf = { ...docx('2', 2), filename: 'Quote.pdf', mimeType: 'application/pdf' };
    const { snapshot, ports } = await snapshotWith([scan], { issue: { attachments: [pdf] } });
    expect(ports.downloadAttachment).not.toHaveBeenCalled();
    expect(snapshot.documents).toEqual([]);
    expect(snapshot.skippedDocuments).toEqual([]);
    expect(snapshot.dataRead).not.toContain('documentText');
  });

  it('reads at most the 5 newest .docx files and lists the rest as skipped', async () => {
    const attachments = [1, 2, 3, 4, 5, 6, 7].map((d) => docx(String(d), d));
    const files = Object.fromEntries(attachments.map((a) => [a.id, DRAFT]));
    const { snapshot } = await snapshotWith([scan], { issue: { attachments }, files });
    expect(DOCX_MAX_FILES).toBe(5);
    expect(snapshot.documents?.map((d) => d.attachmentId)).toEqual(['7', '6', '5', '4', '3']);
    expect(snapshot.skippedDocuments).toEqual([
      { attachmentId: '2', filename: 'Draft_2.docx', reason: 'Only the 5 newest .docx files are read.' },
      { attachmentId: '1', filename: 'Draft_1.docx', reason: 'Only the 5 newest .docx files are read.' },
    ]);
  });

  it('skips files over 10 MB without downloading them', async () => {
    const { snapshot, ports } = await snapshotWith([scan], {
      issue: { attachments: [docx('1', 1, DOCX_MAX_BYTES + 1)] },
    });
    expect(ports.downloadAttachment).not.toHaveBeenCalled();
    expect(snapshot.skippedDocuments).toEqual([
      { attachmentId: '1', filename: 'Draft_1.docx', reason: 'Larger than 10 MB.' },
    ]);
  });

  it('skips corrupt files and failed downloads with a reason', async () => {
    const { snapshot } = await snapshotWith([scan], {
      issue: { attachments: [docx('1', 1), docx('2', 2)] },
      files: { '1': bytes('corrupt.docx') },
    });
    expect(snapshot.documents).toEqual([]);
    expect(snapshot.skippedDocuments).toEqual([
      { attachmentId: '2', filename: 'Draft_2.docx', reason: 'The file could not be downloaded.' },
      { attachmentId: '1', filename: 'Draft_1.docx', reason: 'The file could not be opened as a .docx.' },
    ]);
  });

  it('in privacy mode never downloads, leaves documents null and omits documentText', async () => {
    const { snapshot, ports } = await snapshotWith(
      [scan],
      { issue: { attachments: [docx('1', 1)] }, files: { '1': DRAFT } },
      true,
    );
    expect(ports.downloadAttachment).not.toHaveBeenCalled();
    expect(snapshot.documents).toBeNull();
    expect(snapshot.dataRead).not.toContain('documentText');
  });

  it('downloads nothing when no enabled check reads documents', async () => {
    const off = { ...scan, enabled: false };
    const { snapshot, ports } = await snapshotWith([off], {
      issue: { attachments: [docx('1', 1)] },
      files: { '1': DRAFT },
    });
    expect(ports.downloadAttachment).not.toHaveBeenCalled();
    expect(snapshot.documents).toEqual([]);
  });
});

describe('buildSnapshot: linked pages', () => {
  const site = 'https://one-atlas-antp.atlassian.net';

  it('measures each linked Confluence page and records linkedPage', async () => {
    const { snapshot, ports } = await snapshotWith([pageCheck], {
      remoteLinks: [
        {
          url: `${site}/wiki/spaces/LEG/pages/111/Policy`,
          globalId: 'appId=abc&pageId=111',
          applicationType: 'com.atlassian.confluence',
        },
        { url: `${site}/wiki/spaces/LEG/pages/222/Other` },
        { url: 'https://example.com/not-confluence' },
      ],
      pages: { '111': 450, '222': null },
    });
    expect(ports.getPageContentLength).toHaveBeenCalledWith('111', 'user');
    expect(snapshot.linkedPages).toEqual([
      { url: `${site}/wiki/spaces/LEG/pages/111/Policy`, found: true, contentChars: 450 },
      { url: `${site}/wiki/spaces/LEG/pages/222/Other`, found: false },
    ]);
    expect(snapshot.dataRead).toContain('linkedPage');
  });

  it('gives null (could not verify) when the links cannot be read', async () => {
    const { ports } = await fakePorts({ definition: makeDefinition([pageCheck]) });
    ports.getRemoteLinks.mockRejectedValueOnce(new Error('boom'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { snapshot } = await buildSnapshot('10012', SETTINGS, 'user', ports, NOW);
    expect(snapshot.linkedPages).toBeNull();
  });

  it('reads no links when no enabled check needs them', async () => {
    const { snapshot, ports } = await snapshotWith([scan]);
    expect(ports.getRemoteLinks).not.toHaveBeenCalled();
    expect(snapshot.linkedPages).toEqual([]);
    expect(snapshot.dataRead).not.toContain('linkedPage');
  });
});

describe('confluencePageId', () => {
  const site = 'https://one-atlas-antp.atlassian.net';

  it.each([
    [{ url: `${site}/wiki/spaces/LEG/pages/123/Title` }, '123'],
    [{ url: `${site}/wiki/pages/viewpage.action?pageId=456` }, '456'],
    [
      {
        url: `${site}/wiki/x/AbC`,
        globalId: 'appId=1&pageId=789',
        applicationType: 'com.atlassian.confluence',
      },
      '789',
    ],
  ])('finds the page ID in %j', (link, id) => {
    expect(confluencePageId(link, site)).toBe(id);
  });

  it('marks a same-site wiki link without a page ID as unknown', () => {
    expect(confluencePageId({ url: `${site}/wiki/x/AbC` }, site)).toBe('unknown');
  });

  it('ignores other sites and non-wiki links', () => {
    expect(confluencePageId({ url: 'https://other.atlassian.net/wiki/spaces/A/pages/1' }, site)).toBeNull();
    expect(confluencePageId({ url: `${site}/browse/CLSD-1` }, site)).toBeNull();
    expect(confluencePageId({ url: 'not a url' }, site)).toBeNull();
  });
});
