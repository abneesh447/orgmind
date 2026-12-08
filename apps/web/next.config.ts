import type { NextConfig } from 'next';

const apiOrigin = process.env.API_INTERNAL_URL?.replace(/\/$/, '');
const proxyApi = apiOrigin?.startsWith('https://') === true;

const nextConfig: NextConfig = {
  transpilePackages: ['@orgmind/shared'],
  experimental: {
    // The default rewrite proxy closes a chat stream after 30s, which the browser reports as a network error.
    proxyTimeout: 60_000,
  },
  async rewrites() {
    if (!proxyApi || !apiOrigin) return [];
    return [
      { source: '/health', destination: `${apiOrigin}/health` },
      { source: '/auth/:path*', destination: `${apiOrigin}/auth/:path*` },
      { source: '/organizations/:path*', destination: `${apiOrigin}/organizations/:path*` },
      { source: '/api/auth/:path*', destination: `${apiOrigin}/api/auth/:path*` },
      { source: '/integrations/:path*', destination: `${apiOrigin}/integrations/:path*` },
    ];
  },
};
export default nextConfig;
