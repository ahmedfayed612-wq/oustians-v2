"use client";

import { motion, useReducedMotion } from "motion/react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/**
 * The OUST roof: two pitched strokes meeting at a gold apex. It is the one
 * recurring brand device (logo, story ring accent, auth stage, empty states).
 * Provisional until the official OUST vector mark is supplied.
 */
export function RoofMark({ className, draw = false }: { className?: string; draw?: boolean }) {
  const reduce = useReducedMotion();
  const animate = draw && !reduce;
  return (
    <svg viewBox="0 0 48 40" className={cn("shrink-0", className)} aria-hidden fill="none">
      <motion.path
        d="M4 34 L24 8 L44 34"
        stroke="currentColor"
        strokeWidth={5}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={animate ? { pathLength: 0 } : false}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      />
      <motion.path
        d="M15 34 L24 22 L33 34"
        stroke="currentColor"
        strokeOpacity={0.45}
        strokeWidth={4}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={animate ? { pathLength: 0 } : false}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.7, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
      />
      <motion.circle
        cx={24}
        cy={8}
        r={4.5}
        className="fill-gold"
        initial={animate ? { scale: 0 } : false}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 500, damping: 18, delay: 0.75 }}
        style={{ transformOrigin: "24px 8px" }}
      />
    </svg>
  );
}

export function Wordmark({ className, draw }: { className?: string; draw?: boolean }) {
  const t = useTranslations("meta");
  return (
    <span className={cn("inline-flex items-center gap-2 text-primary", className)}>
      <RoofMark className="h-7 w-8" draw={draw} />
      <span className="text-xl font-bold tracking-tight text-foreground">{t("short")}</span>
    </span>
  );
}
