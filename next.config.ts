import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Old addresses keep working (bookmarks, links sent to editors).
  // The query string is carried over by Next.
  async redirects() {
    return [
      { source: "/review", destination: "/settings/review", permanent: true },
      { source: "/review/:path*", destination: "/settings/review/:path*", permanent: true },
      { source: "/dashboards", destination: "/reports/raw-data", permanent: true },
      { source: "/dashboards/:path*", destination: "/reports/raw-data/:path*", permanent: true },
    ];
  },
};

export default nextConfig;
