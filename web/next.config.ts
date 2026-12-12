import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  // The font and cork for link preview pictures. The build doesn't notice that
  // lib/preview-image.tsx reads them, so Vercel would leave them out.
  outputFileTracingIncludes: { "/**/opengraph-image": ["./assets/**/*"] },
  // Tailwind is wired up in postcss.config.mjs.
};

export default nextConfig;
