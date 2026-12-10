import type { NextConfig } from 'next';

const envAllowedHosts = (process.env.NG_ALLOWED_HOSTS || '')
  .split(',')
  .map((h) => h.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  output: 'standalone',
  images: {
    unoptimized: true,
  },
  allowedDevOrigins: [
    '**.run.app',
    '**.googlers.com',
    '**.googleusercontent.com',
    '127.0.0.1',
    'localhost',
    ...envAllowedHosts,
  ],
};

export default nextConfig;
