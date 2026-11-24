import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /** Hides the compile/static-route indicator; full DevTools shell is suppressed via global CSS (`nextjs-portal`). */
  devIndicators: false,
  async redirects() {
    return [
      /** The Contact page now lives as a section at the bottom of Our Story. */
      { source: "/contact", destination: "/story#contact", permanent: true },
    ];
  },
};

export default nextConfig;
