import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  readGithubFile,
  verifyGithubMcpAccess,
} from '../src/modules/integrations/github-mcp.client.js';

const source = {
  owner: 'octocat',
  repository: 'handbook',
  branch: 'main',
  path: 'docs/team.md',
};

function jsonResponse(status: number, body = ''): Response {
  return new Response(body, { status, headers: { 'content-type': 'text/plain' } });
}

describe('GitHub file access', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reads a repository file with the access token', async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(() => Promise.resolve(jsonResponse(200, '# Team handbook\n')));
    vi.stubGlobal('fetch', fetchMock);

    await expect(verifyGithubMcpAccess('github_pat_test', source)).resolves.toBeUndefined();
    const content = await readGithubFile('github_pat_test', source);

    expect(content).toBe('# Team handbook\n');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, init] = fetchMock.mock.calls[0] as [URL, { headers: Record<string, string> }];
    expect(url.toString()).toBe(
      'https://api.github.com/repos/octocat/handbook/contents/docs/team.md?ref=main',
    );
    expect(init.headers).toMatchObject({
      Authorization: 'Bearer github_pat_test',
      Accept: 'application/vnd.github.raw+json',
      'X-GitHub-Api-Version': '2026-03-10',
    });
  });

  it('explains a rejected token', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(401)));
    await expect(readGithubFile('github_pat_test', source)).rejects.toThrow(
      'GitHub rejected this access token.',
    );
  });

  it('explains a missing file or inaccessible repository', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(404)));
    await expect(readGithubFile('github_pat_test', source)).rejects.toThrow(
      'GitHub could not find that file.',
    );
  });

  it('rejects a folder path', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(200, '[{"type":"file"}]')));
    await expect(readGithubFile('github_pat_test', source)).rejects.toThrow(
      'Choose a file path, not a folder.',
    );
  });
});
