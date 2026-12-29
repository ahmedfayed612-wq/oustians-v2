"use client";

import { useEffect, useState } from "react";

export type Counts = { notifications: number; messages: number; groupInvites: number };

/** "resync": the connection was away for a moment, so fetch again whatever is on screen. */
type LiveEvent = { type: "resync" } | { type: "conversations"; ids: string[] } | { type: "counts"; counts: Counts };
/**
 * Runs `fn` at once, then at most once per `gapMs`: one message causes several
 * events in a row (sent, delivered, seen), and one fetch at the end covers them.
 */
function atMostEvery(gapMs: number, fn: () => void) {
  let wait: ReturnType<typeof setTimeout> | null = null;
  let again = false;
  return function run() {
    if (wait) {
      again = true;
      return;
    }
    again = false;
    fn();
    wait = setTimeout(() => {
      wait = null;
      if (again) run();
    }, gapMs);
  };
}

const subscribers = new Set<(e: LiveEvent) => void>();

/** Calls `refresh` when a live event `matches`, at most once per `gapMs`. Both should be stable (useCallback). */
export function useLiveRefresh(matches: (e: LiveEvent) => boolean, refresh: () => void, gapMs: number) {
  useEffect(() => {
    const run = atMostEvery(gapMs, refresh);
    const on = (e: LiveEvent) => {
      if (matches(e)) run();
    };
    subscribers.add(on);
    return () => {
      subscribers.delete(on);
    };
  }, [matches, refresh, gapMs]);
}

export function useLiveCounts(initial: Counts) {
  const [counts, setCounts] = useState(initial);
  useEffect(() => {
    let es: EventSource | null = null;
    let retry: ReturnType<typeof setTimeout> | null = null;
    let failures = 0;
    let before = false;
    const resync = () => subscribers.forEach((s) => s({ type: "resync" }));
    const open = () => {
      es = new EventSource("/api/live");
      es.addEventListener("hello", () => {
        failures = 0;
        if (before) resync();
        before = true;
      });
      es.addEventListener("resync", resync);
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
        // At different moments for everyone, so a restarted server isn't hit by all at once.
        retry = setTimeout(open, Math.min(30000, 1000 * 2 ** failures++) * (1 + Math.random() * 2));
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
