import type { NextConfig } from "next";
import { STORAGE_CONFIG } from "./src/config/storage";

const nextConfig: NextConfig = {
  serverExternalPackages: ['geoip-lite'],
  experimental: {
    cpus: 4,
    proxyClientMaxBodySize: STORAGE_CONFIG.NEXT_BODY_SIZE_LIMIT_BYTES,
    serverActions: {
      bodySizeLimit: STORAGE_CONFIG.NEXT_BODY_SIZE_LIMIT_BYTES,
    },
  },
  /* config options here */
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "erpn.nutri-shift.com",
      },
      {
        protocol: "https",
        hostname: "placehold.co",
      },
      {
        protocol: "https",
        hostname: "ui-avatars.com",
      },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
