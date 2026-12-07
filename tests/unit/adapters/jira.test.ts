import { beforeEach, describe, expect, it, vi } from 'vitest';

const { asUser, asApp, requestJiraMock } = vi.hoisted(() => {
  const requestJiraMock = vi.fn();
  return {
    requestJiraMock,
    asUser: vi.fn(() => ({ requestJira: requestJiraMock })),
    asApp: vi.fn(() => ({ requestJira: requestJiraMock })),
  };
});

vi.mock('@forge/api', () => ({
  default: { asUser, asApp },
  route: (strings: TemplateStringsArray, ...values: unknown[]) =>
    strings.reduce(
      (acc, s, i) => acc + s + (i < values.length ? encodeURIComponent(String(values[i])) : ''),
      '',
    ),
}));

import { hasProjectPermission, requestJira, statusToErrorCode } from '../../../src/adapters/jira';
import { AppError } from '../../../src/errors';

function response(status: number, body = ''): Response {
  return { ok: status >= 200 && status < 300, status, text: async () => body } as Response;
}

const path = '/rest/api/3/issue/10001' as never;

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('statusToErrorCode', () => {
  it.each([
    [401, 'FORBIDDEN'],
    [403, 'FORBIDDEN'],
    [404, 'NOT_FOUND'],
    [400, 'VALIDATION'],
    [500, 'UPSTREAM'],
    [502, 'UPSTREAM'],
    [503, 'UPSTREAM'],
    [429, 'UPSTREAM'],
  ])('maps %i to %s', (status, code) => {
    expect(statusToErrorCode(status)).toBe(code);
  });
});

describe('requestJira', () => {
  it('calls Jira as the user or as the app', async () => {
    requestJiraMock.mockResolvedValue(response(200, '{"a":1}'));
    await requestJira('user', path);
    expect(asUser).toHaveBeenCalledTimes(1);
    expect(asApp).not.toHaveBeenCalled();

    await requestJira('app', path);
    expect(asApp).toHaveBeenCalledTimes(1);
  });

  it('parses JSON and sends JSON bodies', async () => {
    requestJiraMock.mockResolvedValue(response(200, '{"key":"CLSD-4"}'));
    const result = await requestJira<{ key: string }>('user', path, {
      method: 'PUT',
      body: { a: 1 },
    });
    expect(result).toEqual({ key: 'CLSD-4' });
    expect(requestJiraMock).toHaveBeenCalledWith(path, {
      method: 'PUT',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: '{"a":1}',
    });
  });

  it('returns undefined for 204 and empty bodies', async () => {
    requestJiraMock.mockResolvedValueOnce(response(204));
    expect(await requestJira('app', path)).toBeUndefined();
    requestJiraMock.mockResolvedValueOnce(response(200, ''));
    expect(await requestJira('app', path)).toBeUndefined();
  });

  it.each([
    [403, 'FORBIDDEN'],
    [404, 'NOT_FOUND'],
    [500, 'UPSTREAM'],
  ])('throws an AppError for %i with code %s and no Jira details', async (status, code) => {
    requestJiraMock.mockResolvedValue(response(status, '{"errorMessages":["secret internals"]}'));
    const error = await requestJira('user', path).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).code).toBe(code);
    expect((error as AppError).message).not.toMatch(/secret/);
  });

  it('throws UPSTREAM when the request itself fails', async () => {
    requestJiraMock.mockRejectedValue(new Error('network down'));
    await expect(requestJira('user', path)).rejects.toMatchObject({ code: 'UPSTREAM' });
  });
});

describe('hasProjectPermission', () => {
  it('asks Jira as the user and reads havePermission', async () => {
    requestJiraMock.mockResolvedValue(
      response(
        200,
        JSON.stringify({ permissions: { SERVICEDESK_AGENT: { havePermission: true } } }),
      ),
    );
    await expect(hasProjectPermission('CLSD', 'SERVICEDESK_AGENT')).resolves.toBe(true);
    expect(asUser).toHaveBeenCalledTimes(1);
    expect(asApp).not.toHaveBeenCalled();
    expect(requestJiraMock.mock.calls[0]?.[0]).toBe(
      '/rest/api/3/mypermissions?projectKey=CLSD&permissions=SERVICEDESK_AGENT',
    );
  });

  it('is false when the permission is missing or denied', async () => {
    requestJiraMock.mockResolvedValueOnce(
      response(
        200,
        JSON.stringify({ permissions: { SERVICEDESK_AGENT: { havePermission: false } } }),
      ),
    );
    await expect(hasProjectPermission('CLSD', 'SERVICEDESK_AGENT')).resolves.toBe(false);
    requestJiraMock.mockResolvedValueOnce(response(200, JSON.stringify({ permissions: {} })));
    await expect(hasProjectPermission('CLSD', 'SERVICEDESK_AGENT')).resolves.toBe(false);
  });
});
