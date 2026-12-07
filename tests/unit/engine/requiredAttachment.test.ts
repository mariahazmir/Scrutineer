import { describe, expect, it } from 'vitest';
import { requiredAttachment } from '../../../src/engine/checks/requiredAttachment';
import { attachment, config, ctx } from './checkHarness';

const quote = config('requiredAttachment', { keywords: ['quote'] });

describe('requiredAttachment (C-1, FR-010)', () => {
  it('passes when a filename contains the keyword, ignoring case', () => {
    const result = requiredAttachment(
      quote,
      ctx({ attachments: [attachment('Signed_QUOTE_Acme.pdf')] }),
    );
    expect(result.outcome).toBe('pass');
    expect(result.reason).toContain('Signed_QUOTE_Acme.pdf');
  });

  it('passes when any of several keywords matches', () => {
    const check = config('requiredAttachment', { keywords: ['contract', 'offer'] });
    const result = requiredAttachment(
      check,
      ctx({ attachments: [attachment('Offer letter.docx')] }),
    );
    expect(result.outcome).toBe('pass');
  });

  it('passes when several attachments match, naming the newest', () => {
    const result = requiredAttachment(
      quote,
      ctx({
        attachments: [
          attachment('quote_v1.pdf', '2026-12-01T09:00:00.000+0800'),
          attachment('quote_v2.pdf', '2026-12-05T09:00:00.000+0800'),
        ],
      }),
    );
    expect(result.outcome).toBe('pass');
    expect(result.reason).toContain('quote_v2.pdf');
  });

  it('flags when no filename matches, and names the keywords', () => {
    const check = config('requiredAttachment', { keywords: ['contract', 'offer'] });
    const result = requiredAttachment(check, ctx({ attachments: [attachment('Draft_v3.docx')] }));
    expect(result.outcome).toBe('flag');
    expect(result.reason).toBe('No attachment has "contract" or "offer" in its filename.');
  });

  it('flags when there are no attachments at all', () => {
    const result = requiredAttachment(quote, ctx({ attachments: [] }));
    expect(result.outcome).toBe('flag');
    expect(result.reason).toBe('No attachment has "quote" in its filename.');
  });

  it('does not match the keyword against the file extension only by accident of case', () => {
    const check = config('requiredAttachment', { keywords: ['PDF'] });
    expect(requiredAttachment(check, ctx({ attachments: [attachment('quote.pdf')] })).outcome).toBe(
      'pass',
    );
  });

  it('cannot verify a check with no keywords', () => {
    const check = config('requiredAttachment', { keywords: [] });
    const result = requiredAttachment(check, ctx({ attachments: [attachment('quote.pdf')] }));
    expect(result.outcome).toBe('flag');
    expect(result.reason).toMatch(/^Could not verify:/);
  });
});
