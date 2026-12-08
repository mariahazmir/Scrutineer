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
      (acc, s, i) => {
        if (i >= values.length) return acc + s;
        const v = values[i];
        // Like Forge's route: URLSearchParams pass through as a query, everything else is escaped.
        return acc + s + (v instanceof URLSearchParams ? v.toString() : encodeURIComponent(String(v)));
      },
      '',
    ),
}));

import {
  canBrowseIssue,
  downloadAttachment,
  getDisplayNames,
  getIssueProperty,
  getRemoteLinks,
  getSiteUrl,
  hasGlobalPermission,
  hasProjectPermission,
  listFields,
  listProjectStatuses,
  requestJira,
  statusToErrorCode,
} from '../../../src/adapters/jira';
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

describe('hasGlobalPermission', () => {
  it('asks Jira as the user, with no project', async () => {
    requestJiraMock.mockResolvedValue(
      response(200, JSON.stringify({ permissions: { ADMINISTER: { havePermission: true } } })),
    );
    await expect(hasGlobalPermission('ADMINISTER')).resolves.toBe(true);
    expect(asUser).toHaveBeenCalledTimes(1);
    expect(requestJiraMock.mock.calls[0]?.[0]).toBe(
      '/rest/api/3/mypermissions?permissions=ADMINISTER',
    );
  });

  it('is false when Jira says no or leaves the permission out', async () => {
    requestJiraMock.mockResolvedValueOnce(
      response(200, JSON.stringify({ permissions: { ADMINISTER: { havePermission: false } } })),
    );
    await expect(hasGlobalPermission('ADMINISTER')).resolves.toBe(false);
    requestJiraMock.mockResolvedValueOnce(response(200, '{}'));
    await expect(hasGlobalPermission('ADMINISTER')).resolves.toBe(false);
  });
});

describe('listProjectStatuses', () => {
  it('flattens the statuses of every issue type, once each', async () => {
    requestJiraMock.mockResolvedValue(
      response(
        200,
        JSON.stringify([
          {
            name: 'Task',
            statuses: [
              { id: '1', name: 'Open' },
              { id: '10044', name: 'In Review By Legal' },
            ],
          },
          {
            name: 'Bug',
            statuses: [
              { id: 10044, name: 'In Review By Legal' },
              { id: '3', name: 'Done' },
            ],
          },
          { name: 'Empty' },
        ]),
      ),
    );
    expect(await listProjectStatuses('CLSD')).toEqual([
      { id: '1', name: 'Open' },
      { id: '10044', name: 'In Review By Legal' },
      { id: '3', name: 'Done' },
    ]);
    expect(requestJiraMock.mock.calls[0]?.[0]).toBe('/rest/api/3/project/CLSD/statuses');
  });
});

describe('listFields', () => {
  it('maps id, name and schema type, sorted by name', async () => {
    requestJiraMock.mockResolvedValue(
      response(
        200,
        JSON.stringify([
          { id: 'customfield_10840', name: 'Contract value', schema: { type: 'number' } },
          { id: 'attachment', name: 'Attachment', schema: { type: 'array' } },
          { id: 'thumbnail', name: 'Images' },
        ]),
      ),
    );
    expect(await listFields()).toEqual([
      { id: 'attachment', name: 'Attachment', type: 'array' },
      { id: 'customfield_10840', name: 'Contract value', type: 'number' },
      { id: 'thumbnail', name: 'Images', type: '' },
    ]);
  });
});

describe('downloadAttachment', () => {
  it('asks for the content without a redirect and returns the bytes', async () => {
    requestJiraMock.mockResolvedValue({
      ok: true,
      status: 200,
      arrayBuffer: async () => new Uint8Array([80, 75, 3, 4]).buffer,
    });
    const bytes = await downloadAttachment('20001', 'app');
    expect(asApp).toHaveBeenCalled();
    expect(requestJiraMock.mock.calls[0]?.[0]).toBe('/rest/api/3/attachment/content/20001?redirect=false');
    expect([...bytes]).toEqual([80, 75, 3, 4]);
  });

  it('throws a typed error on a failed download', async () => {
    requestJiraMock.mockResolvedValue(response(404));
    await expect(downloadAttachment('1', 'user')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});

describe('getRemoteLinks', () => {
  it('keeps the URL, global ID and application type of each link', async () => {
    requestJiraMock.mockResolvedValue(
      response(
        200,
        JSON.stringify([
          {
            globalId: 'appId=1&pageId=2',
            application: { type: 'com.atlassian.confluence' },
            object: { url: 'https://s.atlassian.net/wiki/x' },
          },
          { object: { url: 'https://example.com' } },
          { object: {} },
        ]),
      ),
    );
    expect(await getRemoteLinks('10012', 'user')).toEqual([
      {
        url: 'https://s.atlassian.net/wiki/x',
        globalId: 'appId=1&pageId=2',
        applicationType: 'com.atlassian.confluence',
      },
      { url: 'https://example.com' },
    ]);
  });
});

describe('getSiteUrl', () => {
  it('returns the base URL from serverInfo', async () => {
    requestJiraMock.mockResolvedValue(response(200, '{"baseUrl":"https://s.atlassian.net"}'));
    expect(await getSiteUrl('user')).toBe('https://s.atlassian.net');
  });
});

describe('canBrowseIssue', () => {
  it('asks Jira, as the app, whether that user may browse that issue', async () => {
    requestJiraMock.mockResolvedValue(
      response(200, JSON.stringify({ projectPermissions: [{ permission: 'BROWSE_PROJECTS', issues: [66402] }] })),
    );
    expect(await canBrowseIssue('acc-me', '66402')).toBe(true);
    expect(asApp).toHaveBeenCalled();
    expect(asUser).not.toHaveBeenCalled();
    const [url, init] = requestJiraMock.mock.calls[0] as [string, { method: string; body: string }];
    expect(url).toBe('/rest/api/3/permissions/check');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({
      accountId: 'acc-me',
      projectPermissions: [{ permissions: ['BROWSE_PROJECTS'], issues: [66402] }],
    });
  });

  it('is false when the issue is not in the answer', async () => {
    requestJiraMock.mockResolvedValue(
      response(200, JSON.stringify({ projectPermissions: [{ permission: 'BROWSE_PROJECTS', issues: [] }] })),
    );
    expect(await canBrowseIssue('acc-me', '66402')).toBe(false);
  });
});

describe('getDisplayNames', () => {
  it('looks up each account once in one bulk call', async () => {
    requestJiraMock.mockResolvedValue(
      response(200, JSON.stringify({ values: [{ accountId: 'a:1', displayName: 'Dana' }, { accountId: 'b' }] })),
    );
    expect(await getDisplayNames(['a:1', 'a:1', 'b'], 'user')).toEqual({ 'a:1': 'Dana' });
    expect(requestJiraMock.mock.calls[0]?.[0]).toBe(
      '/rest/api/3/user/bulk?accountId=a%3A1&accountId=b&maxResults=50',
    );
  });

  it('makes no call for no accounts', async () => {
    expect(await getDisplayNames([], 'user')).toEqual({});
    expect(requestJiraMock).not.toHaveBeenCalled();
  });
});

describe('getIssueProperty', () => {
  it('returns the stored value', async () => {
    requestJiraMock.mockResolvedValueOnce(
      response(200, JSON.stringify({ key: 'scrutineer.readiness', value: { state: 'ready', flags: 0 } })),
    );
    await expect(getIssueProperty('10001', 'scrutineer.readiness', 'app')).resolves.toEqual({
      state: 'ready',
      flags: 0,
    });
    expect(asApp).toHaveBeenCalled();
    expect(requestJiraMock.mock.calls[0]?.[0]).toBe('/rest/api/3/issue/10001/properties/scrutineer.readiness');
  });

  it('returns null when the property was never set', async () => {
    requestJiraMock.mockResolvedValueOnce(response(404, '{}'));
    await expect(getIssueProperty('10001', 'scrutineer.readiness', 'app')).resolves.toBeNull();
  });

  it('throws other failures', async () => {
    requestJiraMock.mockResolvedValueOnce(response(500, '{}'));
    await expect(getIssueProperty('10001', 'scrutineer.readiness', 'app')).rejects.toBeInstanceOf(AppError);
  });
});
