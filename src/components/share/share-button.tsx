"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { Check, Share2 } from "lucide-react";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

/**
 * Phones get their own share menu; computers copy the link. The link opens
 * only for people who may already see the thing, after they sign in.
 */
export function useShare() {
  const t = useTranslations("share");
  return async (path: string): Promise<boolean> => {
    const url = location.origin + path;
    if (typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ url });
        return true;
      } catch (e) {
        if (e instanceof Error && e.name === "AbortError") return false; // they closed the menu
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t("copied"));
      return true;
    } catch {
      toast.error(t("failed"));
      return false;
    }
  };
}

export function ShareButton({ path, label, showLabel, className }: { path: string; label: string; showLabel?: boolean; className?: string }) {
  const share = useShare();
  const [done, setDone] = useState(false);
  const Icon = done ? Check : Share2;
  return (
    <button
      type="button"
      onClick={async () => {
        if (!(await share(path))) return;
        setDone(true);
        setTimeout(() => setDone(false), 1600);
      }}
      aria-label={showLabel ? undefined : label}
      title={showLabel ? undefined : label}
      className={cn("inline-flex items-center justify-center gap-2 text-muted-foreground hover:bg-secondary", className)}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={done ? "done" : "share"} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} className="grid">
          <Icon className={cn("size-[18px]", done && "text-success")} aria-hidden />
        </motion.span>
      </AnimatePresence>
      {showLabel && label}
    </button>
  );
}
