"use client";

import { useEffect, useState } from "react";

/**
 * "128 views", and counts this one. `views` is the total from before the page
 * was opened, or a newer one after a live update.
 */
export function ViewCount({ threadKey, views }: { threadKey: string; views: number }) {
  const [counted, setCounted] = useState<number | null>(null);

  useEffect(() => {
    // Waits a moment, so React's double run in development counts once.
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/views/${threadKey}`, { method: "POST", keepalive: true });
        if (response.ok) setCounted((await response.json()).views);
      } catch {
        // Offline: this one just isn't counted.
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [threadKey]);

  const total = Math.max(views, counted ?? views + 1);
  return (
    <span>
      {total.toLocaleString("en")} {total === 1 ? "view" : "views"}
    </span>
  );
}
