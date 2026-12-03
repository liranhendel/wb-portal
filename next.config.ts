import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "loglig.com" },
      { protocol: "https", hostname: "www.loglig.com" }
    ]
  },
  async rewrites() {
    return [
      { source: "/", destination: "/portal.html" }
    ];
  }
};

export default nextConfig;
