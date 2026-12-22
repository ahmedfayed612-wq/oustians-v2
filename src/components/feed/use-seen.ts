"use client";

import { useEffect, type RefObject } from "react";

const DWELL_MS = 1000;
const FLUSH_MS = 2000;

/**
 * Reports posts as seen after they are on screen for one second: at least half
 * of the post, or half the screen for posts taller than the screen. Looks for
 * `data-seen-id` inside `root`, and sends ids in batches.
 */
export function useSeen(root: RefObject<HTMLElement | null>, count: number) {
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const timers = new Map<Element, ReturnType<typeof setTimeout>>();
    const sent = new Set<string>();
    const batch: string[] = [];
    let flushTimer: ReturnType<typeof setTimeout> | undefined;

    const flush = () => {
      clearTimeout(flushTimer);
      flushTimer = undefined;
      while (batch.length) {
        const ids = batch.splice(0, 50);
        // Best effort: a lost view only means the post may show again.
        fetch("/api/views", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids }), keepalive: true }).catch(() => {});
      }
    };
    const stop = (t: Element) => {
      clearTimeout(timers.get(t));
      timers.delete(t);
    };
    const start = (t: Element, id: string) => {
      if (timers.has(t)) return;
      timers.set(
        t,
        setTimeout(() => {
          stop(t);
          if (document.visibilityState !== "visible") return;
          sent.add(id);
          io.unobserve(t);
          batch.push(id);
          flushTimer ??= setTimeout(flush, FLUSH_MS);
        }, DWELL_MS),
      );
    };
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = (e.target as HTMLElement).dataset.seenId;
          if (!id || sent.has(id)) continue;
          const enough = e.intersectionRatio >= 0.5 || e.intersectionRect.height >= window.innerHeight / 2;
          if (enough) start(e.target, id);
          else stop(e.target);
        }
      },
      { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.75, 1] },
    );
    el.querySelectorAll("[data-seen-id]").forEach((t) => io.observe(t));
    const onHide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      timers.forEach((t) => clearTimeout(t));
      io.disconnect();
      flush();
    };
  }, [root, count]);
}
