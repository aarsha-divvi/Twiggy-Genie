import type { NextConfig } from 'next';

const backendTarget = process.env.API_PROXY_TARGET || 'http://127.0.0.1:4000';

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  transpilePackages: ['@twiggy/shared'],
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${backendTarget}/api/:path*`,
      },
      {
        source: '/mcp',
        destination: `${backendTarget}/mcp`,
      },
      {
        source: '/health',
        destination: `${backendTarget}/health`,
      },
    ];
  },
};

export default nextConfig;
