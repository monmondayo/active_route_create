import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
