import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 's3-talktalk-storage.s3.us-east-1.amazonaws.com',
      },
    ],
  },
  // Add serverActions configuration with increased body size limit
  experimental: {
    serverActions: {
      bodySizeLimit: '20mb', // Increase the body size limit to 20MB
    },
  },
}

export default nextConfig
