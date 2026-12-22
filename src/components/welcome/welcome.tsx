"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";
import { RoofMark } from "@/components/brand";
import { PreferenceToggles } from "@/components/shell/preference-toggles";
import { cn } from "@/lib/utils";
import { ChatPiece, EventPiece, PeoplePiece, PollPiece, PrivacyPiece } from "./pieces";

/**
 * One day under one roof. The gold dot of the logo is the sun: it rises at the
 * eave in the first screen and crosses the roof as the visitor scrolls from
 * the morning lecture to the evening. Everything else on the page stays quiet.
 */
const DAY = [
  { key: "morning", sky: "#cfe3df", ink: "#10191c", roof: "#0d5357", Piece: PeoplePiece },
  { key: "break", sky: "#e6efea", ink: "#10191c", roof: "#0d5357", Piece: PollPiece },
  { key: "noon", sky: "#f8efcf", ink: "#10191c", roof: "#0d5357", Piece: EventPiece },
  { key: "afternoon", sky: "#ead9a2", ink: "#10191c", roof: "#0d5357", Piece: ChatPiece },
  { key: "evening", sky: "#07373a", ink: "#f7f6f1", roof: "#f7f6f1", Piece: PrivacyPiece },
] as const;

// Roof geometry in the drawing's own units: eave, apex, eave.
const LEFT = 30;
const RIGHT = 370;
const APEX = 40;
const EAVE = 190;
const roofY = (x: number) => APEX + (Math.abs(x - 200) / 170) * (EAVE - APEX);

function Roof({ progress, stroke, className }: { progress: MotionValue<number>; stroke: string; className?: string }) {
  const rtl = useLocale() === "ar";
  const cx = useTransform(progress, (p) => LEFT + (RIGHT - LEFT) * (rtl ? 1 - p : p));
  const cy = useTransform(cx, roofY);
  return (
    <svg viewBox="0 0 400 212" className={className} aria-hidden fill="none" style={{ color: stroke }}>
      <path d={`M${LEFT} ${EAVE} L200 ${APEX} L${RIGHT} ${EAVE}`} stroke="currentColor" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" className="transition-colors duration-700" />
      <path d="M112 190 L200 112 L288 190" stroke="currentColor" strokeOpacity={0.4} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" className="transition-colors duration-700" />
      <motion.circle cx={cx} cy={cy} r={17} fill="#d2b54a" />
    </svg>
  );
}

export function Welcome() {
  const t = useTranslations("welcome");
  return (
    <div className="bg-background">
      <Hero />
      <main id="main">
        <Day />
        <section className="bg-[#0d5357] px-5 py-20 text-[#f7f6f1] md:px-10 md:py-28" aria-labelledby="start-h">
          <div className="mx-auto flex max-w-6xl flex-col gap-10 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 id="start-h" className="text-4xl font-bold leading-tight md:text-6xl md:leading-[1.15]">
                {t("start.title")}
              </h2>
              <p className="mt-5 max-w-[46ch] text-lg text-[#f7f6f1]/85">{t("start.body")}</p>
              <p className="mt-2 max-w-[46ch] text-lg text-[#f7f6f1]/85">{t("start.phone")}</p>
            </div>
            <Doors className="shrink-0" />
          </div>
        </section>
      </main>
      <footer className="bg-[#07373a] px-5 py-8 text-sm text-[#f7f6f1]/75 md:px-10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <span className="inline-flex items-center gap-2 font-semibold text-[#f7f6f1]">
            <RoofMark className="h-5 w-6" />
            {t("brand")}
          </span>
          <p>{t("examples")}</p>
        </div>
      </footer>
    </div>
  );
}

function Doors({ className }: { className?: string }) {
  const t = useTranslations("welcome");
  return (
    <div className={cn("flex flex-wrap items-center gap-3", className)}>
      <Link href="/auth/sign-up" className="flex h-13 items-center rounded-md bg-[#f7f6f1] px-7 text-base font-semibold text-[#0d5357] transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98]">
        {t("join")}
      </Link>
      <Link href="/auth/sign-in" className="flex h-13 items-center rounded-md border border-[#f7f6f1]/45 px-6 text-base font-semibold hover:bg-white/10">
        {t("signIn")}
      </Link>
    </div>
  );
}

function Hero() {
  const t = useTranslations("welcome");
  const reduce = useReducedMotion();
  const rtl = useLocale() === "ar";
  const sunX = rtl ? 930 : 270;
  const draw = { duration: 1.3, ease: [0.22, 1, 0.36, 1] as const };
  return (
    <header className="relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-[#0d5357] text-[#f7f6f1]">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 pt-[max(env(safe-area-inset-top),1.25rem)] md:px-10 xl:px-0">
        <span className="inline-flex items-center gap-2.5">
          <RoofMark className="h-8 w-9" />
          <span className="text-xl font-bold">{t("brand")}</span>
        </span>
        <PreferenceToggles tone="dark" />
      </div>
      <div className="mx-auto w-full max-w-6xl flex-1 px-5 pt-[8svh] md:px-10 xl:px-0">
        <h1 className="max-w-[12ch] text-[3.4rem] font-bold leading-[1.12] text-balance sm:text-7xl md:max-w-none lg:text-[6.25rem]">{t("title")}</h1>
        <p className="mt-6 max-w-[44ch] text-lg leading-relaxed text-[#f7f6f1]/85 md:text-xl">{t("body")}</p>
        <Doors className="mt-8" />
      </div>
      {/* The roof rises over the bottom edge; the sun is already on its way up. */}
      <svg viewBox="0 0 1200 210" className="-z-10 mt-6 block w-[130%] max-w-none self-center md:w-full" aria-hidden fill="none">
        <motion.path d="M-60 240 L600 45 L1260 240" stroke="#f7f6f1" strokeWidth={26} strokeLinejoin="round" initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={draw} />
        <motion.path d="M160 270 L600 140 L1040 270" stroke="#f7f6f1" strokeOpacity={0.4} strokeWidth={20} strokeLinejoin="round" initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ ...draw, delay: 0.25 }} />
        <motion.circle cx={sunX} cy={143} r={38} fill="#d2b54a" initial={reduce ? false : { cy: 320 }} animate={{ cy: 143 }} transition={{ type: "spring", stiffness: 60, damping: 13, delay: 0.9 }} />
      </svg>
    </header>
  );
}

function Day() {
  const t = useTranslations("welcome.day");
  const list = useRef<HTMLOListElement>(null);
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  const { scrollYProgress } = useScroll({ target: list, offset: ["start center", "end center"] });
  const eased = useSpring(scrollYProgress, { stiffness: 120, damping: 28, restDelta: 0.001 });
  const now = DAY[active];
  return (
    <section aria-labelledby="day-h" className="mx-auto max-w-6xl md:px-10 md:py-24 xl:px-0">
      <h2 id="day-h" className="px-5 pb-8 pt-16 text-3xl font-bold md:px-0 md:pb-14 md:pt-0 md:text-5xl md:leading-tight">
        {t("title")}
      </h2>
      <div className="md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-14">
        <div className="sticky top-0 z-10 md:top-[8vh] md:h-[84vh]">
          <div aria-hidden className="flex h-[27svh] items-end justify-between gap-3 overflow-hidden px-5 pb-4 pt-[max(env(safe-area-inset-top),1rem)] transition-colors duration-700 md:h-full md:flex-col md:items-stretch md:rounded-[28px] md:p-10" style={{ backgroundColor: now.sky, color: now.ink }}>
            <div className="shrink-0 md:order-none">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={now.key} initial={{ opacity: 0, y: reduce ? 0 : 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduce ? 0 : -18 }} transition={{ duration: 0.22 }}>
                  <p className="text-6xl font-bold leading-none tabular-nums md:text-[8.5rem]">{t(`${now.key}.time`)}</p>
                  <p className="mt-2 text-base font-medium md:mt-4 md:text-2xl">{t(`${now.key}.part`)}</p>
                </motion.div>
              </AnimatePresence>
            </div>
            <Roof progress={eased} stroke={now.roof} className="h-full min-h-0 w-auto max-w-[58%] md:h-auto md:w-full md:max-w-none" />
          </div>
        </div>
        <ol ref={list}>
          {DAY.map(({ key, Piece }, i) => (
            <motion.li key={key} onViewportEnter={() => setActive(i)} viewport={{ margin: "-55% 0px -44% 0px" }} className="flex min-h-[74svh] flex-col justify-center px-5 py-14 md:min-h-[84vh] md:px-0">
              <h3 className="text-[1.75rem] font-bold leading-snug md:text-4xl md:leading-snug">
                <span className="sr-only">
                  {t(`${key}.time`)} {t(`${key}.part`)}.{" "}
                </span>
                {t(`${key}.title`)}
              </h3>
              <p className="mt-3 max-w-[48ch] text-[17px] leading-relaxed text-muted-foreground">{t(`${key}.body`)}</p>
              <div className="mt-8">
                <Piece />
              </div>
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  );
}
