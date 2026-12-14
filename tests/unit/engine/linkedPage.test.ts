/** T081: linkedPage (C-7, contracts/engine.md, research R9). The engine sees lengths only. */
import { describe, expect, it } from 'vitest';
import { linkedPage } from '../../../src/engine/checks/linkedPage';
import { config, ctx } from './checkHarness';

const check = config('linkedPage', { minContentChars: 200 });
const page = (n: number, contentChars?: number, found = true) => ({
  url: `https://example.atlassian.net/wiki/spaces/LEG/pages/${n}`,
  found,
  ...(contentChars === undefined ? {} : { contentChars }),
});

describe('linkedPage (C-7)', () => {
  it('passes when every linked page has enough content', () => {
    expect(linkedPage(check, ctx({ linkedPages: [page(1, 450), page(2, 200)] }))).toEqual({
      outcome: 'pass',
      reason: 'Both linked pages have at least 200 characters of content.',
    });
    expect(linkedPage(check, ctx({ linkedPages: [page(1, 450)] })).reason).toBe(
      'The linked page has 450 characters of content (at least 200 needed).',
    );
  });

  it('flags a page that is too short, with its link as evidence', () => {
    expect(linkedPage(check, ctx({ linkedPages: [page(1, 450), page(2, 35)] }))).toEqual({
      outcome: 'flag',
      reason: 'A linked page has only 35 characters of content. At least 200 are needed.',
      evidence: page(2).url,
    });
  });

  it('says Scrutineer is not installed on Confluence instead of a bare Could not verify (FR-088)', () => {
    const r = linkedPage(check, ctx({ linkedPages: [page(7, undefined, false)], unavailable: ['confluenceNotInstalled'] }));
    expect(r.outcome).toBe('flag');
    expect(r.reason).toBe(
      "Could not verify: Scrutineer isn't installed on Confluence on this site. A site admin can install it there too (the Confluence step in the setup guide).",
    );
  });

  it('flags a page that could not be opened', () => {
    expect(linkedPage(check, ctx({ linkedPages: [page(7, undefined, false)] }))).toEqual({
      outcome: 'flag',
      reason: 'A linked page could not be opened. It may have been deleted, or you cannot see it.',
      evidence: page(7).url,
    });
  });

  it('is N/A when no page is linked', () => {
    expect(linkedPage(check, ctx({ linkedPages: [] }))).toEqual({
      outcome: 'na',
      reason: 'No Confluence page is linked.',
    });
  });

  it('cannot verify when the links could not be read', () => {
    const result = linkedPage(check, ctx({ linkedPages: null }));
    expect(result.outcome).toBe('flag');
    expect(result.reason).toBe('Could not verify: the linked pages could not be read.');
  });

  it('still runs in privacy mode, which covers attachments only (research R9)', () => {
    expect(linkedPage(check, ctx({ documents: null, linkedPages: [page(1, 300)] }, true)).outcome).toBe(
      'pass',
    );
  });
});
