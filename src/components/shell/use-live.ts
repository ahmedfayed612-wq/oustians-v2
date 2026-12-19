"use client";

import { useEffect, useState } from "react";

export type Counts = { notifications: number; messages: number; groupInvites: number };

type LiveEvent = { type: "conversations"; ids: string[] } | { type: "counts"; counts: Counts };
const subscribers = new Set<(e: LiveEvent) => void>();

/** Subscribe to live events from the shell's single EventSource. */
export function useLiveEvents(handler: (e: LiveEvent) => void) {
  useEffect(() => {
    subscribers.add(handler);
    return () => {
      subscribers.delete(handler);
    };
  }, [handler]);
}

export function useLiveCounts(initial: Counts) {
  const [counts, setCounts] = useState(initial);
  useEffect(() => {
    let es: EventSource | null = null;
    let retry: ReturnType<typeof setTimeout> | null = null;
    const open = () => {
      es = new EventSource("/api/live");
      es.addEventListener("counts", (e) => {
        const c = JSON.parse((e as MessageEvent).data) as Counts;
        setCounts(c);
        subscribers.forEach((s) => s({ type: "counts", counts: c }));
      });
      es.addEventListener("conversations", (e) => {
        const { ids } = JSON.parse((e as MessageEvent).data) as { ids: string[] };
        subscribers.forEach((s) => s({ type: "conversations", ids }));
      });
      es.onerror = () => {
        es?.close();
        retry = setTimeout(open, 3000);
      };
    };
    open();
    return () => {
      es?.close();
      if (retry) clearTimeout(retry);
    };
  }, []);
  return counts;
}
