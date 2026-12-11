import { useEffect, useRef } from "react";

/**
 * Cuts a text block with "…" after as many whole lines as fit in its box.
 *
 * The element must get its height from layout (e.g. `flex: 1 1 0` with
 * `min-height: 0`) and have `display: -webkit-box; -webkit-box-orient: vertical`.
 * We measure the space it's given, divide by the line height, and set
 * `-webkit-line-clamp`. We also cap its height at exactly that many lines:
 * the clamp alone draws the "…" but leaves any following line visible when
 * the box is a bit taller than the whole lines. Re-measures whenever the box
 * resizes (rotation, window resize, grid changes).
 */
export function useLineClamp<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const fit = () => {
      // Measure the full space on offer (without our previous cap).
      el.style.maxHeight = "";
      const cs = getComputedStyle(el);
      const fontSize = parseFloat(cs.fontSize);
      const lh = parseFloat(cs.lineHeight);
      // Most browsers report px; fall back to the 1.15 multiplier we use.
      const lineHeight = Number.isFinite(lh) && lh > 4 ? lh : fontSize * 1.15;
      const lines = Math.max(1, Math.floor((el.clientHeight + 0.5) / lineHeight));
      el.style.setProperty("-webkit-line-clamp", String(lines));
      el.style.maxHeight = `${lines * lineHeight}px`;
    };

    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return ref;
}
