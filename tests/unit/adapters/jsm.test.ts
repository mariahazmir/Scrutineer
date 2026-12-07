import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../../../src/errors';

const { requestJira } = vi.hoisted(() => ({ requestJira: vi.fn() }));

vi.mock('@forge/api', () => ({
  route: (strings: TemplateStringsArray, ...values: unknown[]) =>
    strings.reduce((acc, s, i) => acc + s + (i < values.length ? String(values[i]) : ''), ''),
}));
vi.mock('../../../src/adapters/jira', () => ({ requestJira }));

import { getRequest, listRequestTypes, listServiceDesks } from '../../../src/adapters/jsm';

beforeEach(() => vi.clearAllMocks());

describe('getRequest', () => {
  it('returns the request type ID as a string', async () => {
    requestJira.mockResolvedValue({ issueKey: 'CLSD-4', requestTypeId: '25' });
    expect(await getRequest('10001', 'user')).toEqual({ requestTypeId: '25' });
    expect(requestJira).toHaveBeenCalledWith('user', '/rest/servicedeskapi/request/10001');
  });

  it('returns null when the issue is not a service request (404)', async () => {
    requestJira.mockRejectedValue(new AppError('NOT_FOUND', 'not found'));
    expect(await getRequest('10001', 'app')).toEqual({ requestTypeId: null });
  });

  it('passes other errors on', async () => {
    requestJira.mockRejectedValue(new AppError('FORBIDDEN', 'no'));
    await expect(getRequest('10001', 'user')).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});

describe('listRequestTypes', () => {
  it('follows pages until isLastPage', async () => {
    requestJira
      .mockResolvedValueOnce({
        values: [
          { id: '25', name: 'Request a contract review', issueTypeId: '10050' },
          { id: '26', name: 'General Questions for legal', issueTypeId: '10051' },
        ],
        isLastPage: false,
        start: 0,
        size: 2,
      })
      .mockResolvedValueOnce({
        values: [{ id: 27, name: 'Emailed request', issueTypeId: 10052 }],
        isLastPage: true,
        start: 2,
        size: 1,
      });

    const types = await listRequestTypes('10', 'user');
    expect(types).toEqual([
      { id: '25', name: 'Request a contract review', issueTypeId: '10050' },
      { id: '26', name: 'General Questions for legal', issueTypeId: '10051' },
      { id: '27', name: 'Emailed request', issueTypeId: '10052' },
    ]);
    expect(requestJira).toHaveBeenNthCalledWith(
      2,
      'user',
      '/rest/servicedeskapi/servicedesk/10/requesttype?start=2&limit=50',
    );
  });
});

describe('listServiceDesks', () => {
  it('follows pages and maps id, projectKey and projectName', async () => {
    requestJira
      .mockResolvedValueOnce({
        values: [{ id: 10, projectKey: 'CLSD', projectName: 'Contract legal' }],
        isLastPage: false,
        start: 0,
        size: 1,
      })
      .mockResolvedValueOnce({
        values: [{ id: '11', projectKey: 'IT', projectName: 'IT help' }],
        isLastPage: true,
        start: 1,
        size: 1,
      });
    expect(await listServiceDesks()).toEqual([
      { id: '10', projectKey: 'CLSD', projectName: 'Contract legal' },
      { id: '11', projectKey: 'IT', projectName: 'IT help' },
    ]);
    expect(requestJira).toHaveBeenNthCalledWith(
      2,
      'user',
      '/rest/servicedeskapi/servicedesk?start=1&limit=50',
    );
  });
});
