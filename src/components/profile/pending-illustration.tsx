"use client";

import { motion, useReducedMotion } from "motion/react";

/** The roof again: a small house whose window lights up in a slow loop while you wait. */
export function PendingIllustration() {
  const reduce = useReducedMotion();
  return (
    <svg viewBox="0 0 160 120" className="mt-8 h-32 w-44 text-primary" aria-hidden fill="none">
      <motion.path
        d="M20 70 L80 22 L140 70"
        stroke="currentColor"
        strokeWidth={8}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={reduce ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      />
      <rect x="40" y="64" width="80" height="48" rx="8" className="fill-secondary" />
      <motion.rect
        x="70"
        y="78"
        width="20"
        height="20"
        rx="4"
        className="fill-gold"
        animate={reduce ? undefined : { opacity: [0.35, 1, 0.35] }}
        transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
      />
      <circle cx="80" cy="22" r="7" className="fill-gold" />
    </svg>
  );
}
