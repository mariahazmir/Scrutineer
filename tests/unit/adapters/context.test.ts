/** T133: why Assets could not be read (FR-080). Each test loads a fresh module: the workspace ID is cached. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { requestJiraMock, client } = vi.hoisted(() => {
  const requestJiraMock = vi.fn();
  return { requestJiraMock, client: vi.fn(() => ({ requestJira: requestJiraMock })) };
});

vi.mock('@forge/api', () => ({
  default: { asUser: client, asApp: client },
  route: (strings: TemplateStringsArray, ...values: unknown[]) =>
    strings.reduce((acc, s, i) => acc + s + (i < values.length ? String(values[i]) : ''), ''),
}));

const reply = (status: number, body: unknown = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  text: async () => JSON.stringify(body),
});

async function findAssets() {
  const mod = await import('../../../src/adapters/context');
  return mod.findAssets('Vendor', 'Acme Ltd', 'user');
}

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('findAssets', () => {
  it('reads the matching objects with their attributes by name', async () => {
    requestJiraMock
      .mockResolvedValueOnce(reply(200, { values: [{ workspaceId: 'w1' }] }))
      .mockResolvedValueOnce(
        reply(200, {
          values: [{ objectKey: 'VEN-1', label: 'Acme Ltd', attributes: [{ objectTypeAttributeId: 7, objectAttributeValues: [{ value: 'Approved' }] }] }],
          objectTypeAttributes: [{ id: 7, name: 'Status' }],
        }),
      );
    expect(await findAssets()).toEqual([{ objectKey: 'VEN-1', label: 'Acme Ltd', attributes: { Status: 'Approved' } }]);
  });

  it('says the site has no Assets when there is no workspace', async () => {
    requestJiraMock.mockResolvedValueOnce(reply(200, { values: [] }));
    await expect(findAssets()).rejects.toMatchObject({ source: 'assetsAbsent' });
  });

  it('says the site has no Assets when the workspace call is not found', async () => {
    requestJiraMock.mockResolvedValueOnce(reply(404));
    await expect(findAssets()).rejects.toMatchObject({ source: 'assetsAbsent' });
  });

  it.each([401, 403])('says the app has no access when Assets refuses the query (%i)', async (status) => {
    requestJiraMock
      .mockResolvedValueOnce(reply(200, { values: [{ workspaceId: 'w1' }] }))
      .mockResolvedValueOnce(reply(status));
    await expect(findAssets()).rejects.toMatchObject({ source: 'assetsNoAccess' });
  });

  it('lets other failures through, so the check says "Could not verify"', async () => {
    requestJiraMock
      .mockResolvedValueOnce(reply(200, { values: [{ workspaceId: 'w1' }] }))
      .mockResolvedValueOnce(reply(500));
    await expect(findAssets()).rejects.toMatchObject({ code: 'UPSTREAM' });
  });
});
