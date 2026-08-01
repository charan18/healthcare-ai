import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ["@hwp/api-client", "@hwp/types", "@hwp/utils"],
};

export default nextConfig;
