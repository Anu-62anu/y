// import type { NextConfig } from "next";

// const nextConfig: NextConfig = {
//     /* config options here */
// };

// export default nextConfig;

import type { NextConfig } from "next";
 
const nextConfig: NextConfig = {
  experimental: {
    // serverComponentsExternalPackages: ['@looker/sdk-node', '@looker/sdk-rtl', '@looker/sdk'],
   serverExternalPackages: ['@looker/sdk-node', '@looker/sdk-rtl', '@looker/sdk'],
  },
  webpack: (config, { isServer }) => {
    if (isServer) {
      config.externals = config.externals || [];
      config.externals.push('@looker/sdk-node', '@looker/sdk-rtl', '@looker/sdk');
    }
    return config;
  },
};
 
export default nextConfig;
