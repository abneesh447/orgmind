import { env } from '../../config/env.js';

const GITHUB_API_VERSION = '2026-03-10';

type GithubSource = { owner: string; repository: string; branch: string; path: string };

export class GitHubFileAccessError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GitHubFileAccessError';
  }
}

function fileUrl(source: GithubSource): URL {
  const path = source.path
    .replace(/^\/+/, '')
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  const url = new URL(
    `https://api.github.com/repos/${encodeURIComponent(source.owner)}/${encodeURIComponent(source.repository)}/contents/${path}`,
  );
  url.searchParams.set('ref', source.branch);
  return url;
}

function messageForStatus(status: number): string {
  if (status === 401) return 'GitHub rejected this access token.';
  if (status === 403) {
    return 'This token cannot read the repository. Give it Contents: Read access, and authorize SSO if the organization requires it.';
  }
  if (status === 404) {
    return 'GitHub could not find that file. Check the owner, repository, branch, path, and that the token can read the repository.';
  }
  return 'GitHub could not read that file. Check the repository details and access token.';
}

export async function readGithubFile(accessToken: string, source: GithubSource): Promise<string> {
  let response: Response;
  try {
    response = await fetch(fileUrl(source), {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/vnd.github.raw+json',
        'X-GitHub-Api-Version': GITHUB_API_VERSION,
        'User-Agent': 'orgmind',
      },
      redirect: 'follow',
    });
  } catch {
    throw new GitHubFileAccessError('Could not reach GitHub. Try again in a moment.');
  }

  if (!response.ok) throw new GitHubFileAccessError(messageForStatus(response.status));

  const text = await response.text();
  const trimmed = text.trim();
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
    throw new GitHubFileAccessError('Choose a file path, not a folder.');
  }
  if (!trimmed) throw new GitHubFileAccessError('That GitHub file is empty.');
  if (Buffer.byteLength(text, 'utf8') > env.MAX_DOCUMENT_TEXT_BYTES) {
    throw new GitHubFileAccessError(
      'The connected text file exceeds the configured document text limit.',
    );
  }
  return text;
}

export async function verifyGithubMcpAccess(
  accessToken: string,
  source: GithubSource,
): Promise<void> {
  await readGithubFile(accessToken, source);
}
