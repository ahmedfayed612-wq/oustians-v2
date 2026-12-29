"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUp } from "lucide-react";
import { loadFeedAction, newPostsAction } from "@/actions/feed";
import type { PostDTO } from "@/server/feed";
import { EmptyState, ErrorState, PostSkeleton } from "@/components/ui/misc";
import { PostCard } from "./post-card";
import { useSeen } from "./use-seen";

export function FeedList({
  initial,
  initialCursor,
  authorId,
  suggestions,
  empty,
  since: sinceProp,
  note: noteProp,
  end: endProp,
}: {
  initial: PostDTO[];
  initialCursor: string | null;
  authorId?: string;
  /** Rendered on phones after roughly every two posts. */
  suggestions?: React.ReactNode;
  empty?: React.ReactNode;
  /** When the list was made. Only posts newer than this count as "new posts". */
  since?: string;
  /** Shown above the first post. */
  note?: React.ReactNode;
  /** Replaces the default "all caught up" line. */
  end?: React.ReactNode;
}) {
  const t = useTranslations("feed");
  // A server refresh must not change what the reader is looking at, so all of these keep their first value.
  const [{ since, note, end }] = useState({ since: sinceProp, note: noteProp, end: endProp });
  const [posts, setPosts] = useState(initial);
  const postsRef = useRef(posts);
  useEffect(() => {
    postsRef.current = posts;
  }, [posts]);
  const [cursor, setCursor] = useState(initialCursor);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [fresh, setFresh] = useState<PostDTO[]>([]);
  const sentinel = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  useSeen(list, posts.length);

  const more = useCallback(async () => {
    if (!cursor || loading) return;
    setLoading(true);
    setFailed(false);
    const res = await loadFeedAction(cursor, authorId);
    setLoading(false);
    if (!res.ok) return setFailed(true);
    setPosts((p) => [...p, ...res.data.posts.filter((n) => !p.some((x) => x.id === n.id))]);
    setCursor(res.data.nextCursor);
  }, [cursor, loading, authorId]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => e[0]?.isIntersecting && more(), { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, [more]);

  // "New posts" pill: check every 45 s, never shift what the reader is looking at.
  useEffect(() => {
    if (authorId) return;
    let from = since ?? postsRef.current[0]?.createdAt ?? new Date().toISOString();
    const h = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      const res = await newPostsAction(from);
      if (!res.ok || !res.data.length) return;
      from = res.data[0].createdAt;
      const known = new Set(postsRef.current.map((p) => p.id));
      setFresh((f) => [...res.data.filter((p) => !known.has(p.id) && !f.some((x) => x.id === p.id)), ...f]);
    }, 45000);
    return () => clearInterval(h);
  }, [authorId, since]);

  if (!posts.length && !cursor) return <>{empty ?? <EmptyState title={t("emptyTitle")} body={t("emptyBody")} />}</>;

  return (
    <div className="relative">
      <AnimatePresence>
        {fresh.length > 0 && (
          <motion.div initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }} className="sticky top-16 z-20 flex justify-center md:top-4">
            <button
              type="button"
              onClick={() => {
                setPosts((p) => [...fresh, ...p]);
                setFresh([]);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-md"
            >
              <ArrowUp className="size-4" aria-hidden />
              {t("newPosts", { count: fresh.length })}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      {note}
      <ol ref={list} className="flex flex-col gap-4" aria-label={t("label")}>
        {posts.map((p, i) => (
          <Fragment key={p.id}>
            <li data-seen-id={p.mine ? undefined : p.id}>
              <PostCard post={p} />
            </li>
            {suggestions && (i === 1 || i % 8 === 1) && <li className="md:hidden">{suggestions}</li>}
          </Fragment>
        ))}
      </ol>
      <div ref={sentinel} aria-hidden />
      {loading && (
        <div className="mt-4">
          <PostSkeleton />
        </div>
      )}
      {failed && <ErrorState onRetry={more} />}
      {!cursor && (end ?? (posts.length > 4 && <p className="py-10 text-center text-sm text-muted-foreground">{t("end")}</p>))}
    </div>
  );
}
