import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 's3-talktalk-storage.s3.us-east-1.amazonaws.com',
      },
      {
        protocol: 'https',
        hostname: 'subject-image-lab04.s3.ap-southeast-1.amazonaws.com',
      },
      {
        protocol: 'https',
        hostname: 'truongawsbucket123.s3.ap-southeast-2.amazonaws.com',
      },
      {
        protocol: 'https',
        hostname: 's3-talktalk.ap-southeast-1.amazonaws.com',
      },
      {
        protocol: 'https',
        hostname: 'mylabnghia.s3.ap-southeast-1.amazonaws.com',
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
