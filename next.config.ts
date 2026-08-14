import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [{
      source: '/(.*)',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), payment=(), usb=()' },
        { key: 'X-Frame-Options', value: 'DENY' },
      ],
    }]
  },
  // Allow external images for Leaflet markers
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'unpkg.com',
      },
    ],
  },
  // Suppress hydration warnings for Leaflet
  reactStrictMode: true,
};

export default nextConfig;
