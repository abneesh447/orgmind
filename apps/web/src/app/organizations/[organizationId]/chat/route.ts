import type { NextRequest } from 'next/server';

export const maxDuration = 60;

const apiOrigin = (
  process.env.API_INTERNAL_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  'http://localhost:4001'
).replace(/\/$/, '');

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ organizationId: string }> },
) {
  const { organizationId } = await context.params;
  const headers = new Headers(request.headers);
  headers.delete('host');
  headers.delete('connection');
  headers.delete('content-length');
  headers.delete('accept-encoding');

  let upstream: Response;
  try {
    upstream = await fetch(
      `${apiOrigin}/organizations/${encodeURIComponent(organizationId)}/chat`,
      {
        method: 'POST',
        headers,
        body: request.body,
        duplex: 'half',
      } as Parameters<typeof fetch>[1],
    );
  } catch {
    return Response.json(
      {
        error: {
          code: 'CHAT_UPSTREAM_UNAVAILABLE',
          message: 'The assistant could not be reached. Try again in a moment.',
        },
      },
      { status: 502 },
    );
  }

  const responseHeaders = new Headers(upstream.headers);
  responseHeaders.delete('content-encoding');
  responseHeaders.delete('content-length');
  responseHeaders.delete('transfer-encoding');
  return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
}
