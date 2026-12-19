"use client";

import { useTranslations } from "next-intl";
import { motion } from "motion/react";
import { Check, CheckCheck, Clock, CircleExclamationPoint } from "lucide-react";
import type { Tick } from "@/server/messages";
import { cn } from "@/lib/utils";

/** Clock → ✓ sent → ✓✓ delivered → teal ✓✓ seen. */
export function Ticks({ tick, className }: { tick: Tick | "failed"; className?: string }) {
  const t = useTranslations("chat.tick");
  const Icon = tick === "sending" ? Clock : tick === "sent" ? Check : tick === "failed" ? CircleExclamationPoint : CheckCheck;
  return (
    <motion.span key={tick} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={cn("inline-flex", className)} title={t(tick)}>
      <Icon
        className={cn("size-3.5", tick === "seen" ? "text-[#5fd4c4]" : tick === "failed" ? "text-destructive" : "opacity-70")}
        aria-label={t(tick)}
        strokeWidth={2.4}
      />
    </motion.span>
  );
}
