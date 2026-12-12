"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { createPoller } from "@/lib/poller";

type Props = {
  slug: string;
  /** The thread and version this page is showing (from the server). */
  threadKey: string;
  version: number;
};

const ACTIVITY_EVENTS = ["pointerdown", "keydown", "scroll"] as const;

/**
 * Keeps an open board up to date (shows nothing itself). See lib/poller.ts for
 * when it checks.
 *
 * When the server has a different version, router.refresh() fetches the page's
 * data again and React updates only what changed: ticks, flipped cards and the
 * scroll position stay. If the thread is gone (deleted or archived), the
 * refreshed page says so. A refresh that fails is simply tried again at the
 * next check, because the version shown is still the old one.
 */
export function LiveUpdates({ slug, threadKey, version }: Props) {
  const router = useRouter();
  const shown = useRef({ threadKey, version });
  useEffect(() => {
    shown.current = { threadKey, version };
  }, [threadKey, version]);

  useEffect(() => {
    const poller = createPoller(async () => {
      const response = await fetch(`/api/threads/${slug}/version`, {
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) return;
      const current: { key: string; version: number } | null = await response.json();
      if (current?.key !== shown.current.threadKey || current.version !== shown.current.version) {
        router.refresh();
      }
    });

    const onVisibility = () => poller.setVisible(document.visibilityState === "visible");
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    for (const event of ACTIVITY_EVENTS) {
      window.addEventListener(event, poller.activity, { passive: true, capture: true });
    }
    return () => {
      poller.stop();
      document.removeEventListener("visibilitychange", onVisibility);
      for (const event of ACTIVITY_EVENTS) {
        window.removeEventListener(event, poller.activity, { capture: true });
      }
    };
  }, [slug, router]);

  return null;
}
