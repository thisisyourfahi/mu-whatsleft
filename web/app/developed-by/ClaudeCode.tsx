/** Claude's picture: the little creature from Claude Code, which is Anthropic's. Drawn in blocks, so it's sharp at any size. */
export function ClaudeCode() {
  return (
    <svg
      viewBox="0 -3 16 16"
      role="img"
      aria-label="Claude Code's mascot, a small orange creature made of blocks"
      shapeRendering="crispEdges"
      className="size-full bg-white"
    >
      <path
        fill="#d97757"
        // Body with two eyes cut out, then the arms and the four legs.
        fillRule="evenodd"
        d="M2 0h12v8H2zM4 2v2h1V2zM11 2v2h1V2zM0 4h2v2H0zM14 4h2v2h-2zM3 8h1v2H3zM5 8h1v2H5zM10 8h1v2h-1zM12 8h1v2h-1z"
      />
    </svg>
  );
}
