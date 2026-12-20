import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: '/((?!api|dashboard|seed|_next).*)',
        headers: [
          { key: 'Vercel-CDN-Cache-Control', value: 'public, s-maxage=300, stale-while-revalidate=3600' },
        ],
      },
      {
        source: '/:path*',
        headers: [
          { key: 'x-vercel-skip-toolbar', value: '1' },
        ],
      },
    ];
  },
  images: {
    unoptimized: true,
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 31536000,
    deviceSizes: [640, 1080],
    imageSizes: [128, 256],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'cdn.serastory.com',
      },
      {
        protocol: 'https',
        hostname: '**.r2.dev',
      },
      {
        protocol: 'https',
        hostname: 'pub-abae589697d744c5a947792076432937.r2.dev',
      },
      {
        protocol: 'https',
        hostname: 'serastory.com',
      },
      {
        protocol: 'https',
        hostname: '**.serastory.com',
      },
      {
        protocol: 'https',
        hostname: '**.supabase.co',
      },
      {
        protocol: 'https',
        hostname: '**.ibyteimg.com',
      },
      {
        protocol: 'https',
        hostname: 'encrypted-tbn0.gstatic.com',
      },
      {
        protocol: 'https',
        hostname: 'firebasestorage.googleapis.com',
      },
      {
        protocol: 'https',
        hostname: 'down-id.img.susercontent.com',
      },
      {
        protocol: 'https',
        hostname: 'id.shp.ee',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
  },
  serverExternalPackages: ['nodemailer'],
  allowedDevOrigins: ['172.20.10.4', '192.168.20.104'],
};

export default nextConfig;
  