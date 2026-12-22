"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale, useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

type M = { url: string; width: number; height: number; blur: string | null; alt: string | null };

export function MediaViewer({ media, start, onClose }: { media: M[]; start: number; onClose: () => void }) {
  const t = useTranslations("feed");
  const rtl = useLocale() === "ar";
  const [i, setI] = useState(start);
  const [dir, setDir] = useState(0);
  const go = useCallback(
    (d: number) => {
      setDir(d);
      setI((x) => Math.min(media.length - 1, Math.max(0, x + d)));
    },
    [media.length],
  );
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(rtl ? -1 : 1);
      if (e.key === "ArrowLeft") go(rtl ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [go, onClose, rtl]);
  const m = media[i];
  return createPortal(
    <motion.div
      role="dialog"
      aria-modal
      aria-label={t("photoViewer")}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/92"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      onClick={onClose}
    >
      <button type="button" onClick={onClose} aria-label={t("closeViewer")} className="absolute end-4 top-[max(env(safe-area-inset-top),1rem)] z-10 grid size-11 place-items-center rounded-full bg-white/10 text-white">
        <X className="size-6" />
      </button>
      <AnimatePresence initial={false} custom={dir} mode="popLayout">
        <motion.div
          key={i}
          custom={dir}
          initial={{ opacity: 0, x: dir * (rtl ? -80 : 80) }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: dir * (rtl ? 80 : -80) }}
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          onDragEnd={(_, info) => {
            if (Math.abs(info.offset.x) > 80) go((info.offset.x < 0 ? 1 : -1) * (rtl ? -1 : 1));
          }}
          onClick={(e) => e.stopPropagation()}
          className="relative h-[85dvh] w-[94vw] max-w-5xl"
        >
          <Image src={m.url} alt={m.alt ?? ""} fill className="object-contain" sizes="94vw" unoptimized />
        </motion.div>
      </AnimatePresence>
      {m.alt && (
        <p dir="auto" className="absolute inset-x-4 bottom-12 mx-auto max-h-24 max-w-2xl overflow-y-auto rounded-md bg-black/65 px-4 py-2 text-center text-sm text-white" onClick={(e) => e.stopPropagation()}>
          {m.alt}
        </p>
      )}
      {media.length > 1 && (
        <>
          <button type="button" aria-label={t("previous")} onClick={(e) => (e.stopPropagation(), go(-1))} disabled={i === 0} className="absolute start-3 grid size-11 place-items-center rounded-full bg-white/10 text-white disabled:opacity-30">
            <ChevronLeft className="size-6 flip-rtl" />
          </button>
          <button type="button" aria-label={t("next")} onClick={(e) => (e.stopPropagation(), go(1))} disabled={i === media.length - 1} className="absolute end-3 grid size-11 place-items-center rounded-full bg-white/10 text-white disabled:opacity-30">
            <ChevronRight className="size-6 flip-rtl" />
          </button>
          <p className="absolute bottom-6 text-sm text-white/80 tabular-nums">
            {i + 1} / {media.length}
          </p>
        </>
      )}
    </motion.div>,
    document.body,
  );
}
