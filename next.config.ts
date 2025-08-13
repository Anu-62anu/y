import type { NextConfig } from "next";
 
const nextConfig: NextConfig = {
  experimental: {
    // Use this key (the one you had is invalid in 15.4.5)
    serverComponentsExternalPackages: [
      "@looker/sdk-node",
      "@looker/sdk-rtl",
      "@looker/sdk",
    ],
  },
  webpack: (config, { isServer }) => {
    if (isServer) {
      // Prefer CJS builds on the server to avoid ESM type re-export issues
      config.resolve = config.resolve || {};
      config.resolve.alias = {
        ...(config.resolve.alias || {}),
        "@looker/sdk$": "@looker/sdk/lib/cjs/index.js",
        "@looker/sdk-node$": "@looker/sdk-node/lib/cjs/index.js",
        "@looker/sdk-rtl$": "@looker/sdk-rtl/lib/cjs/index.js",
      };
 
      // Keep them external if you need to (optional)
      config.externals = config.externals || [];
      config.externals.push("@looker/sdk-node", "@looker/sdk-rtl", "@looker/sdk");
    }
    return config;
  },
};
 
export default nextConfig;
