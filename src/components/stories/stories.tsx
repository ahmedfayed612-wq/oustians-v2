"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useFormatter, useLocale, useNow, useTranslations } from "next-intl";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Flag, Plus, Trash, X } from "lucide-react";
import type { StoryGroup } from "@/server/stories";
import { createStoryAction, deleteStoryAction, seenStoryAction } from "@/actions/stories";
import { uploadImage } from "@/lib/upload";
import { Avatar } from "@/components/ui/misc";
import { toast } from "@/components/ui/toast";
import { useErrorText } from "@/components/auth/use-error-text";
import { useMe } from "@/components/shell/app-shell";
import { ReportSheet } from "@/components/feed/report-sheet";

/** D-11: each image shows for 7 seconds. */
const STORY_MS = 7000;

export function StoryTray({ groups }: { groups: StoryGroup[] }) {
  const t = useTranslations("stories");
  const me = useMe();
  const router = useRouter();
  const errorText = useErrorText();
  const [open, setOpen] = useState<number | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const mineIdx = groups.findIndex((g) => g.mine);

  const addStory = (file: File) => {
    setProgress(0);
    uploadImage(file, "story", setProgress)
      .then((img) =>
        start(async () => {
          const res = await createStoryAction({ key: img.key, width: img.width, height: img.height });
          setProgress(null);
          if (!res.ok) return toast.error(errorText(res.error) ?? "");
          toast.success(t("posted"));
          router.refresh();
        }),
      )
      .catch((e: Error) => {
        setProgress(null);
        toast.error(errorText(e.message) ?? "");
      });
  };

  return (
    <section aria-label={t("label")} className="scrollbar-none -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
      <div className="relative flex w-[72px] shrink-0 flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={() => (mineIdx >= 0 ? setOpen(mineIdx) : fileRef.current?.click())}
          className="relative"
          aria-label={mineIdx >= 0 ? t("viewYours") : t("add")}
        >
          <Avatar src={me.avatarUrl} name={me.name} size={64} ring={mineIdx >= 0 ? (groups[mineIdx].allSeen ? "seen" : "unseen") : null} />
          {progress !== null && (
            <svg className="absolute inset-0 size-full -rotate-90" viewBox="0 0 36 36" aria-hidden>
              <circle cx="18" cy="18" r="17" fill="none" stroke="var(--primary)" strokeWidth="2" strokeDasharray={`${progress * 107} 107`} />
            </svg>
          )}
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="absolute end-0 top-[46px] grid size-6 place-items-center rounded-full border-2 border-background bg-primary text-primary-foreground"
          aria-label={t("add")}
        >
          <Plus className="size-3.5" aria-hidden />
        </button>
        <span className="w-full truncate text-center text-xs">{t("yours")}</span>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) addStory(f);
            e.target.value = "";
          }}
        />
      </div>
      {groups.map((g, i) =>
        g.mine ? null : (
          <button key={g.author.id} type="button" onClick={() => setOpen(i)} className="flex w-[72px] shrink-0 flex-col items-center gap-1.5">
            <Avatar src={g.author.avatarUrl} name={g.author.name} size={64} ring={g.allSeen ? "seen" : "unseen"} />
            <span className={`w-full truncate text-center text-xs ${g.allSeen ? "text-muted-foreground" : "font-semibold"}`}>{g.author.name.split(" ")[0]}</span>
          </button>
        ),
      )}
      {open !== null && (
        <StoryViewer
          groups={groups}
          start={open}
          onClose={() => {
            setOpen(null);
            router.refresh();
          }}
        />
      )}
    </section>
  );
}

function StoryViewer({ groups, start, onClose }: { groups: StoryGroup[]; start: number; onClose: () => void }) {
  const t = useTranslations("stories");
  const f = useFormatter();
  const now = useNow({ updateInterval: 60000 });
  const rtl = useLocale() === "ar";
  const reduce = useReducedMotion();
  const [gi, setGi] = useState(start);
  const [si, setSi] = useState(() => {
    const first = groups[start].stories.findIndex((s) => !s.seen);
    return first >= 0 ? first : 0;
  });
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [reporting, setReporting] = useState(false);
  const g = groups[gi];
  const s = g?.stories[si];

  const next = useCallback(() => {
    setElapsed(0);
    if (si < g.stories.length - 1) setSi(si + 1);
    else if (gi < groups.length - 1) {
      setGi(gi + 1);
      setSi(0);
    } else onClose();
  }, [si, gi, g, groups.length, onClose]);
  const prev = useCallback(() => {
    setElapsed(0);
    if (si > 0) setSi(si - 1);
    else if (gi > 0) {
      setGi(gi - 1);
      setSi(groups[gi - 1].stories.length - 1);
    }
  }, [si, gi, groups]);

  useEffect(() => {
    if (s && !s.seen && !g.mine) void seenStoryAction(s.id);
  }, [s, g]);

  useEffect(() => {
    if (paused || reporting) return;
    const startAt = performance.now() - elapsed;
    let raf = 0;
    const tick = (ts: number) => {
      const e = ts - startAt;
      if (e >= STORY_MS) return next();
      setElapsed(e);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused, reporting, gi, si, next]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === " ") setPaused((p) => !p);
      if (e.key === "ArrowRight") (rtl ? prev : next)();
      if (e.key === "ArrowLeft") (rtl ? next : prev)();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [next, prev, onClose, rtl]);

  if (!g || !s) return null;
  return createPortal(
    <motion.div
      role="dialog"
      aria-modal
      aria-label={t("viewerLabel", { name: g.author.name })}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black"
      initial={reduce ? false : { opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
    >
      <motion.div
        className="relative h-dvh w-full max-w-[480px] select-none overflow-hidden md:h-[92dvh] md:rounded-lg"
        drag="y"
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.6 }}
        onDragEnd={(_, info) => info.offset.y > 120 && onClose()}
        onPointerDown={() => setPaused(true)}
        onPointerUp={() => setPaused(false)}
        onPointerLeave={() => setPaused(false)}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={s.id} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Image src={s.url} alt={t("imageAlt", { name: g.author.name })} fill className="object-contain" sizes="480px" unoptimized priority />
          </motion.div>
        </AnimatePresence>

        <div className="absolute inset-x-0 top-0 bg-gradient-to-b from-black/60 to-transparent px-3 pb-10 pt-[max(env(safe-area-inset-top),0.75rem)]">
          <div className="flex gap-1" aria-hidden>
            {g.stories.map((x, i) => (
              <span key={x.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/35">
                <span
                  className="block h-full origin-[var(--o)] bg-white [--o:left] rtl:[--o:right]"
                  style={{ transform: `scaleX(${i < si ? 1 : i > si ? 0 : elapsed / STORY_MS})` }}
                />
              </span>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2.5 text-white">
            <Avatar src={g.author.avatarUrl} name={g.author.name} size={36} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{g.author.name}</p>
              <p className="text-xs text-white/75">{f.relativeTime(new Date(Math.min(new Date(s.createdAt).getTime(), now.getTime())), now)}</p>
            </div>
            {g.mine ? (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={async () => {
                  await deleteStoryAction(s.id);
                  onClose();
                }}
                aria-label={t("delete")}
                className="grid size-10 place-items-center rounded-full hover:bg-white/15"
              >
                <Trash className="size-5" />
              </button>
            ) : (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => setReporting(true)}
                aria-label={t("report")}
                className="grid size-10 place-items-center rounded-full hover:bg-white/15"
              >
                <Flag className="size-5" />
              </button>
            )}
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onClose}
              aria-label={t("close")}
              className="grid size-10 place-items-center rounded-full hover:bg-white/15"
            >
              <X className="size-6" />
            </button>
          </div>
        </div>
        {/* Tap zones: start side goes back, end side goes forward (mirrored in Arabic). */}
        <button type="button" aria-label={t("previous")} onClick={prev} className="absolute inset-y-24 start-0 w-1/3" />
        <button type="button" aria-label={t("next")} onClick={next} className="absolute inset-y-24 end-0 w-2/3" />
        {paused && (
          <span className="pointer-events-none absolute bottom-8 start-1/2 -translate-x-1/2 rounded-full bg-black/50 px-3 py-1 text-xs text-white rtl:translate-x-1/2">
            {t("paused")}
          </span>
        )}
      </motion.div>
      <ReportSheet open={reporting} onOpenChange={setReporting} targetType="story" targetId={s.id} />
    </motion.div>,
    document.body,
  );
}
