"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { Equal, Flame, Lightbulb, MessageSquareText } from "lucide-react";
import { reactAction } from "@/actions/feed";
import { cn } from "@/lib/utils";
import { toast } from "@/components/ui/toast";
import { useErrorText } from "@/components/auth/use-error-text";
import type { ReactionKind } from "@/server/feed";

export const REACTIONS: { kind: ReactionKind; icon: typeof Flame; color: string }[] = [
  { kind: "fire", icon: Flame, color: "text-[#d9622b]" },
  { kind: "insight", icon: Lightbulb, color: "text-gold" },
  { kind: "same", icon: Equal, color: "text-primary" },
  { kind: "talk", icon: MessageSquareText, color: "text-[#5a6bbf] dark:text-[#9aa8f0]" },
];

/**
 * Exactly four reactions (Fire, Insight, Same, Talk). Optimistic: the count
 * and highlight change at once and roll back if the server refuses.
 */
export function ReactionBar({
  targetType,
  targetId,
  initialMine,
  initialCount,
  compact,
}: {
  targetType: "post" | "comment";
  targetId: string;
  initialMine: ReactionKind | null;
  initialCount: number;
  compact?: boolean;
}) {
  const t = useTranslations("reactions");
  const errorText = useErrorText();
  const [mine, setMine] = useState(initialMine);
  const [count, setCount] = useState(initialCount);
  const [, start] = useTransition();
  const [burst, setBurst] = useState<ReactionKind | null>(null);

  const choose = (kind: ReactionKind) => {
    const prev = { mine, count };
    const next = mine === kind ? null : kind;
    setMine(next);
    setCount((c) => c + (next && !mine ? 1 : !next && mine ? -1 : 0));
    if (next) {
      setBurst(next);
      if (typeof navigator !== "undefined" && /android/i.test(navigator.userAgent)) navigator.vibrate?.(8); // D-09
    }
    start(async () => {
      const res = await reactAction({ targetType, targetId, kind: next });
      if (!res.ok) {
        setMine(prev.mine);
        setCount(prev.count);
        toast.error(errorText(res.error) ?? "");
      }
    });
  };

  return (
    <div className="flex items-center gap-1" role="group" aria-label={t("label")}>
      {REACTIONS.map(({ kind, icon: Icon, color }) => {
        const active = mine === kind;
        return (
          <motion.button
            key={kind}
            type="button"
            onClick={() => choose(kind)}
            aria-pressed={active}
            aria-label={t(kind)}
            title={t(kind)}
            whileTap={{ scale: 0.85 }}
            className={cn(
              "relative flex items-center gap-1.5 rounded-full transition-colors",
              compact ? "h-8 px-2 text-xs" : "h-9 px-2.5 text-sm",
              active ? "bg-secondary font-semibold" : "text-muted-foreground hover:bg-secondary",
            )}
          >
            <motion.span
              animate={active ? { scale: [1, 1.45, 1], rotate: [0, -12, 0] } : { scale: 1 }}
              transition={{ duration: 0.38 }}
              className={cn("relative", active && color)}
            >
              <Icon className={compact ? "size-4" : "size-[18px]"} aria-hidden fill={active ? "currentColor" : "none"} fillOpacity={0.18} />
              <AnimatePresence>
                {burst === kind && (
                  <motion.span
                    key="burst"
                    className={cn("absolute inset-0 rounded-full border-2 border-current", color)}
                    initial={{ scale: 0.6, opacity: 0.9 }}
                    animate={{ scale: 2.2, opacity: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.45 }}
                    onAnimationComplete={() => setBurst(null)}
                  />
                )}
              </AnimatePresence>
            </motion.span>
            {!compact && <span className={cn("hidden sm:inline", active && color)}>{t(kind)}</span>}
          </motion.button>
        );
      })}
      {count > 0 && (
        <motion.span key={count} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="ms-1 text-sm tabular-nums text-muted-foreground">
          {count}
        </motion.span>
      )}
    </div>
  );
}
