import type { NextConfig } from "next";
import { securityHeaders } from "./lib/security-headers";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  poweredByHeader: false, // nobody needs to know what the site is built with
  headers: async () => [
    { source: "/:path*", headers: securityHeaders(process.env.NODE_ENV === "development") },
  ],
  // The font and cork for link preview pictures. The build doesn't notice that
  // lib/preview-image.tsx reads them, so Vercel would leave them out.
  outputFileTracingIncludes: { "/**/opengraph-image": ["./assets/**/*"] },
  // Tailwind is wired up in postcss.config.mjs.
};

export default nextConfig;
