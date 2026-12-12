"use client";

import Link from "next/link";
import { useRef, useSyncExternalStore, type CSSProperties, type KeyboardEvent } from "react";
import { readLastBatch } from "@/lib/last-batch";
import { isValidSlug, threadTitle } from "@/lib/slug";
import { FindBoard } from "./FindBoard";
import { useFocusFollows } from "./HomeCard";
import { useFlip } from "./useFlip";

const noUpdates = () => () => {};

/**
 * The homepage's one dark card. It turns over to the four fields that find a
 * board, and stays open while someone fills them in.
 *
 * If this device remembers a batch, the front opens its board straight away.
 */
export function FindCard() {
  const cardRef = useRef<HTMLLIElement>(null);
  const frontRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const { flipped, flip } = useFlip(backRef, { staysOpen: true });
  useFocusFollows(flipped, cardRef, frontRef, backRef);
  // "" on the server, which can't see this device's storage.
  const saved = useSyncExternalStore(noUpdates, readLastBatch, () => "");
  const known = isValidSlug(saved);

  const asButton = {
    role: "button",
    tabIndex: 0,
    onClick: flip,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      flip();
    },
  };

  return (
    <li
      ref={cardRef}
      className="card home-find"
      style={{ "--tilt": "0.6deg" } as CSSProperties}
      data-flipped={flipped}
    >
      <div className="card-inner">
        <div ref={frontRef} className="card-face card-front" inert={flipped} {...(known ? {} : asButton)}>
          {known ? (
            <>
              <p className="home-title">{threadTitle({ slug: saved })}</p>
              {/* The link covers the whole card, except the button below it. */}
              <Link href={`/${saved}`} className="home-tap after:absolute after:inset-0">
                Open my board
              </Link>
              <button
                type="button"
                className="relative z-10 cursor-pointer underline underline-offset-4"
                onClick={flip}
              >
                find another board
              </button>
            </>
          ) : (
            <>
              <p className="home-title">Don&rsquo;t know your board&rsquo;s address?</p>
              <p className="home-tap">Tap me</p>
            </>
          )}
        </div>
        <div
          ref={backRef}
          className="card-face card-back"
          role="group"
          aria-label="Find your board"
          tabIndex={-1}
          inert={!flipped}
        >
          <FindBoard />
          <button
            type="button"
            className="mx-auto mt-auto cursor-pointer text-sm font-bold underline underline-offset-4"
            onClick={flip}
          >
            flip back
          </button>
        </div>
      </div>
    </li>
  );
}
