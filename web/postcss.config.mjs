// Tailwind runs as a PostCSS plugin, and dev/build use webpack (see package.json).
// With Turbopack, CSS edits and newly used Tailwind classes didn't show up
// until the dev server was restarted; webpack picks both up live.
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
