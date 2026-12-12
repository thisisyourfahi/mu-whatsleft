/*
 * Headers sent with every page, telling browsers what the site never does. A
 * second lock: if a mistake ever let someone put code in a page, it couldn't
 * load more from elsewhere or send anything away. Used by next.config.ts.
 */

/** Everything comes from our own site; nothing needs another one. */
function contentSecurityPolicy(dev: boolean): string {
  return Object.entries({
    "default-src": "'self'",
    // 'unsafe-inline': Next.js puts small scripts in each page. Allowing only
    // those by name would mean building every page from scratch for every visit
    // (decided in T7.4). While developing, React and reloading need more.
    "script-src": `'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
    "connect-src": `'self'${dev ? " ws:" : ""}`,
    "style-src": "'self' 'unsafe-inline'", // each card's size and tilt
    "img-src": "'self' data:", // the cork
    "object-src": "'none'",
    "base-uri": "'none'",
    "form-action": "'self'",
    "frame-ancestors": "'none'", // no other site can show ours inside its own
  })
    .map(([name, value]) => `${name} ${value}`)
    .join("; ");
}

// Browsers are told to always use https by Vercel itself.
export const securityHeaders = (dev: boolean) => [
  { key: "Content-Security-Policy", value: contentSecurityPolicy(dev) },
  // The same as frame-ancestors, for old browsers.
  { key: "X-Frame-Options", value: "DENY" },
  // Files are only ever what we say they are.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Other sites don't learn which board someone came from.
  { key: "Referrer-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];
