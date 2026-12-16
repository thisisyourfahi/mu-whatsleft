"use client";

import { useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { useFlip, useFocusFollows } from "@/components/useFlip";

type Props = {
  name: string;
  /** Written under the name. */
  line: string;
  /** Degrees. */
  tilt: number;
  picture: ReactNode;
  /** What the back says. */
  children: ReactNode;
};

/**
 * An instant photo with something written on its back. A tap, click, Enter or
 * Space turns it over, like a card on a board. There's nothing to tick, so it
 * turns at once, and it stays on its back until it's turned again.
 */
export function PhotoCard({ name, line, tilt, picture, children }: Props) {
  const cardRef = useRef<HTMLLIElement>(null);
  const frontRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const { flipped, flip } = useFlip(backRef, { staysOpen: true });
  useFocusFollows(flipped, cardRef, frontRef, backRef);

  const asButton = {
    role: "button",
    tabIndex: 0,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault(); // Space would scroll the page
      flip();
    },
  };

  return (
    <li
      ref={cardRef}
      className="card h-100 w-72 text-center"
      style={{ "--tilt": `${tilt}deg` } as CSSProperties}
      data-flipped={flipped}
    >
      <div className="card-inner" onClick={flip}>
        <div ref={frontRef} className="card-face card-front" inert={flipped} {...asButton}>
          <div className="aspect-square overflow-hidden rounded-note">{picture}</div>
          <h2 className="mt-3 text-2xl font-bold">{name}</h2>
          <p className="text-sm text-balance">{line}</p>
        </div>
        <div ref={backRef} className="card-face card-back" inert={!flipped} {...asButton}>
          <div className="my-auto flex flex-col gap-4 px-1 text-balance">
            <p className="text-2xl font-bold">{name}</p>
            {children}
          </div>
        </div>
      </div>
    </li>
  );
}
