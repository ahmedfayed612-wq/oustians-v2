"use client";

import { motion, useReducedMotion } from "motion/react";
import { useTranslations } from "next-intl";
import { RoofMark } from "@/components/brand";
import { PreferenceToggles } from "@/components/shell/preference-toggles";

/**
 * The one bold moment in the product: the roof is drawn stroke by stroke
 * over deep teal, then the campus line settles in. Everything inside the
 * app stays quiet by comparison.
 */
export function AuthStage({ children }: { children: React.ReactNode }) {
  const t = useTranslations("auth.stage");
  const reduce = useReducedMotion();
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative isolate overflow-hidden bg-[#0d5357] text-[#f7f6f1] lg:min-h-dvh">
        {/* Pitched roof lines, the OUST angular motif, kept to the stage only. */}
        <svg aria-hidden className="absolute inset-0 -z-10 size-full opacity-[0.10]" preserveAspectRatio="none" viewBox="0 0 400 600">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <motion.path
              key={i}
              d={`M-40 ${620 - i * 70} L200 ${380 - i * 70} L440 ${620 - i * 70}`}
              stroke="#f7f6f1"
              strokeWidth={1.5}
              fill="none"
              initial={reduce ? false : { pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 1.4, delay: 0.15 + i * 0.12, ease: [0.22, 1, 0.36, 1] }}
            />
          ))}
        </svg>
        <div className="flex h-full flex-col justify-between gap-10 px-6 pb-10 pt-[max(env(safe-area-inset-top),1.5rem)] lg:px-14 lg:py-14">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2.5">
              <RoofMark draw className="h-8 w-9 text-[#f7f6f1]" />
              <span className="text-xl font-bold">{t("brand")}</span>
            </span>
            <PreferenceToggles tone="dark" />
          </div>
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.9, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-md"
          >
            <h1 className="text-3xl font-bold leading-tight lg:text-[2.6rem] lg:leading-[1.15]">{t("headline")}</h1>
            <p className="mt-4 text-base text-[#f7f6f1]/80 lg:text-lg">{t("body")}</p>
          </motion.div>
          <p className="hidden text-sm text-[#f7f6f1]/60 lg:block">{t("footnote")}</p>
        </div>
      </aside>
      <main className="flex items-start justify-center px-5 py-10 lg:items-center lg:px-10">
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-[420px]"
        >
          {children}
        </motion.div>
      </main>
    </div>
  );
}

export function AuthHeading({ title, body }: { title: string; body?: React.ReactNode }) {
  return (
    <header className="mb-8">
      <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
      {body && <p className="mt-2 text-[15px] text-muted-foreground">{body}</p>}
    </header>
  );
}

export function FormAlert({ tone = "error", children }: { tone?: "error" | "info" | "success"; children: React.ReactNode }) {
  const styles = {
    error: "border-destructive/30 bg-destructive-surface text-destructive",
    info: "border-primary/25 bg-secondary text-foreground",
    success: "border-success/30 bg-success-surface text-success",
  }[tone];
  return (
    <motion.p
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-md border px-3.5 py-3 text-sm ${styles}`}
    >
      {children}
    </motion.p>
  );
}
