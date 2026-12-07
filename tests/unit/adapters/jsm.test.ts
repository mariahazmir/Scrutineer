import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../../../src/errors';

const { requestJira } = vi.hoisted(() => ({ requestJira: vi.fn() }));

vi.mock('@forge/api', () => ({
  route: (strings: TemplateStringsArray, ...values: unknown[]) =>
    strings.reduce((acc, s, i) => acc + s + (i < values.length ? String(values[i]) : ''), ''),
}));
vi.mock('../../../src/adapters/jira', () => ({ requestJira }));

import {
  addInternalComment,
  getRequest,
  listRequestTypes,
  listServiceDesks,
  plainTextToAdf,
} from '../../../src/adapters/jsm';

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

describe('addInternalComment', () => {
  it('posts a non-public JSM comment as the app', async () => {
    requestJira.mockResolvedValue({ id: '1' });
    expect(await addInternalComment('10012', 'Hello')).toBe('servicedesk');
    expect(requestJira).toHaveBeenCalledWith('app', '/rest/servicedeskapi/request/10012/comment', {
      method: 'POST',
      body: { body: 'Hello', public: false },
    });
  });

  it('falls back to a Jira comment marked internal when JSM refuses', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    requestJira.mockRejectedValueOnce(new AppError('FORBIDDEN', 'no')).mockResolvedValueOnce({});
    expect(await addInternalComment('10012', 'A\nB')).toBe('jira');
    expect(requestJira).toHaveBeenLastCalledWith('app', '/rest/api/3/issue/10012/comment', {
      method: 'POST',
      body: {
        body: plainTextToAdf('A\nB'),
        properties: [{ key: 'sd.public.comment', value: { internal: true } }],
      },
    });
    warn.mockRestore();
  });

  it('passes on upstream errors without a fallback', async () => {
    requestJira.mockRejectedValueOnce(new AppError('UPSTREAM', 'down'));
    await expect(addInternalComment('10012', 'x')).rejects.toMatchObject({ code: 'UPSTREAM' });
    expect(requestJira).toHaveBeenCalledTimes(1);
  });
});

describe('plainTextToAdf', () => {
  it('keeps each line, joined by hard breaks', () => {
    expect(plainTextToAdf('A\nB')).toEqual({
      type: 'doc',
      version: 1,
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'A' },
            { type: 'hardBreak' },
            { type: 'text', text: 'B' },
          ],
        },
      ],
    });
  });
});
