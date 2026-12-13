import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Version du site, jointe aux retours envoyes a Clarity (lib/api/feedback.ts).
  // npm la pose dans npm_package_version quand on passe par `npm run dev|build`.
  env: {
    NEXT_PUBLIC_APP_VERSION: process.env.npm_package_version ?? "",
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.founderbacon.com",
      },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-DNS-Prefetch-Control", value: "on" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
