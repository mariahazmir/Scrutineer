/** T080: latestVersion (C-6, contracts/engine.md). Reads attachment names only, so privacy mode does not matter. */
import { describe, expect, it } from 'vitest';
import { latestVersion } from '../../../src/engine/checks/latestVersion';
import { attachment, config, ctx } from './checkHarness';

const check = config('latestVersion', { finalKeyword: 'final', keywords: ['policy'] });
const on = (day: number) => `2026-12-0${day}T09:00:00.000+0800`;

describe('latestVersion (C-6)', () => {
  it('passes when the newest matching file is the only one marked final', () => {
    const result = latestVersion(
      check,
      ctx({
        attachments: [
          attachment('Policy_v1.docx', on(1)),
          attachment('Policy_FINAL.docx', on(3)),
          attachment('notes.txt', on(4)),
        ],
      }),
    );
    expect(result).toEqual({
      outcome: 'pass',
      reason: 'The newest file, "Policy_FINAL.docx", is the only one marked "final".',
    });
  });

  it('flags when the newest matching file is not final', () => {
    const result = latestVersion(
      check,
      ctx({ attachments: [attachment('Policy_final.docx', on(1)), attachment('Policy_v3.docx', on(2))] }),
    );
    expect(result).toEqual({
      outcome: 'flag',
      reason: 'The newest file, "Policy_v3.docx", is not marked "final".',
    });
  });

  it('flags when two or more files claim to be final', () => {
    const result = latestVersion(
      check,
      ctx({
        attachments: [attachment('policy final.docx', on(1)), attachment('Policy_final_2.docx', on(2))],
      }),
    );
    expect(result).toEqual({
      outcome: 'flag',
      reason: '2 files are marked "final": "Policy_final_2.docx" and "policy final.docx". Only one should be.',
    });
  });

  it('looks at every attachment when no keywords are set', () => {
    const any = config('latestVersion', { finalKeyword: 'final' });
    expect(latestVersion(any, ctx({ attachments: [attachment('Draft FINAL.pdf', on(1))] })).outcome).toBe(
      'pass',
    );
  });

  it('is N/A when no attachment matches the keywords', () => {
    expect(latestVersion(check, ctx({ attachments: [attachment('quote.pdf', on(1))] }))).toEqual({
      outcome: 'na',
      reason: 'No attachment has "policy" in its filename.',
    });
    expect(latestVersion(config('latestVersion', { finalKeyword: 'final' }), ctx())).toEqual({
      outcome: 'na',
      reason: 'Nothing is attached yet.',
    });
  });

  it('works in privacy mode, because it reads filenames only', () => {
    const result = latestVersion(
      check,
      ctx({ documents: null, attachments: [attachment('Policy_final.docx', on(1))] }, true),
    );
    expect(result.outcome).toBe('pass');
  });
});
