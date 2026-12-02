import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /** Allow template header-image uploads (JPG/PNG up to 4MB) via server actions */
  experimental: {
    serverActions: {
      bodySizeLimit: "5mb",
    },
  },

  /**
   * /pricing showed the old plans. Pricing now lives only behind signup
   * (select-plan), so send old links home. Browsers and crawlers still ask
   * for /favicon.ico even though the page links app/icon.png.
   */
  async redirects() {
    return [
      { source: "/pricing", destination: "/", permanent: false },
      // The blog only had placeholder posts; the guides are the real articles.
      { source: "/blog", destination: "/guides", permanent: false },
      { source: "/favicon.ico", destination: "/icon.png", permanent: true },
      // Email template previews moved to the owner portal; clients never see them.
      { source: "/settings/emails", destination: "/settings", permanent: false },
    ];
  },

  /** llms.txt is the usual name AI crawlers ask for; the files live as llm*.txt. */
  async rewrites() {
    return [
      { source: "/llms.txt", destination: "/llm.txt" },
      { source: "/llms-full.txt", destination: "/llm-full.txt" },
    ];
  },

  /** Security headers applied to all routes */
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "X-DNS-Prefetch-Control",
            value: "on",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },

  /** Image domains — Supabase Storage */
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
};

export default nextConfig;
