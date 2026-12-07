import { beforeEach, describe, expect, it, vi } from 'vitest';

const { asUser, requestConfluenceMock } = vi.hoisted(() => {
  const requestConfluenceMock = vi.fn();
  return { requestConfluenceMock, asUser: vi.fn(() => ({ requestConfluence: requestConfluenceMock })) };
});

vi.mock('@forge/api', () => ({
  default: { asUser, asApp: asUser },
  route: (strings: TemplateStringsArray, ...values: unknown[]) =>
    strings.reduce((acc, s, i) => acc + s + (i < values.length ? String(values[i]) : ''), ''),
}));

import { getPageContentLength, storageTextLength } from '../../../src/adapters/confluence';

const reply = (status: number, body: unknown = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('storageTextLength', () => {
  it('counts visible text only: no tags, entities as one character, spaces collapsed', () => {
    expect(storageTextLength('<h1>Policy</h1><p>Rules &amp;  more</p>')).toBe('Policy Rules x more'.length);
    expect(storageTextLength('<ac:structured-macro ac:name="toc"/>')).toBe(0);
  });
});

describe('getPageContentLength', () => {
  it('reads the storage body as the caller and returns its text length', async () => {
    requestConfluenceMock.mockResolvedValue(reply(200, { body: { storage: { value: '<p>Hello</p>' } } }));
    expect(await getPageContentLength('123', 'user')).toBe(5);
    expect(requestConfluenceMock.mock.calls[0]?.[0]).toBe('/wiki/api/v2/pages/123?body-format=storage');
  });

  it.each([404, 403])('returns null when the page is missing or hidden (%i)', async (status) => {
    requestConfluenceMock.mockResolvedValue(reply(status));
    expect(await getPageContentLength('1', 'user')).toBeNull();
  });

  it('throws on other failures, so the check says "Could not verify"', async () => {
    requestConfluenceMock.mockResolvedValue(reply(500));
    await expect(getPageContentLength('1', 'user')).rejects.toMatchObject({ code: 'UPSTREAM' });
    requestConfluenceMock.mockRejectedValue(new Error('network'));
    await expect(getPageContentLength('1', 'user')).rejects.toMatchObject({ code: 'UPSTREAM' });
  });
});
