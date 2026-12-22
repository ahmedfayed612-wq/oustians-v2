"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { CalendarCheck, Check, EyeOff, Lock, MapPin, ShieldBan, UserPlus } from "lucide-react";
import { Avatar } from "@/components/ui/misc";
import { PollOptions } from "@/components/feed/poll";
import { Ticks } from "@/components/messages/ticks";
import { cn } from "@/lib/utils";

// Small working pieces of the app with invented names. Nothing here is sent anywhere.

export function PeoplePiece() {
  const t = useTranslations("welcome.pieces.people");
  const [asked, setAsked] = useState<string[]>([]);
  return (
    <ul className="divide-y divide-border border-y border-border">
      {(["a", "b", "c"] as const).map((k) => {
        const on = asked.includes(k);
        return (
          <li key={k} className="flex items-center gap-3 py-3.5">
            <Avatar name={t(`${k}.name`)} size={48} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{t(`${k}.name`)}</span>
              <span className="block truncate text-sm text-muted-foreground">{t(`${k}.about`)}</span>
            </span>
            <motion.button
              type="button"
              layout
              whileTap={{ scale: 0.94 }}
              aria-pressed={on}
              onClick={() => setAsked((a) => (on ? a.filter((x) => x !== k) : [...a, k]))}
              className={cn("flex h-10 items-center gap-2 rounded-md px-4 text-sm font-semibold", on ? "bg-secondary text-foreground" : "bg-primary text-primary-foreground")}
            >
              {on ? <Check className="size-4" aria-hidden /> : <UserPlus className="size-4" aria-hidden />}
              {on ? t("asked") : t("connect")}
            </motion.button>
          </li>
        );
      })}
    </ul>
  );
}

const VOTES = { a: 14, b: 9, c: 6 };

export function PollPiece() {
  const t = useTranslations("welcome.pieces.poll");
  const tp = useTranslations("poll");
  const [mine, setMine] = useState<string | null>(null);
  const keys = ["a", "b", "c"] as const;
  return (
    <div className="rounded-lg border border-border bg-card p-5">
      <p className="mb-4 text-lg font-semibold">{t("question")}</p>
      <PollOptions
        label={t("question")}
        mine={mine}
        onVote={setMine}
        total={29 + (mine ? 1 : 0)}
        options={keys.map((k) => ({ id: k, label: t(k), votes: mine ? VOTES[k] + (mine === k ? 1 : 0) : null }))}
      />
      <p className="mt-3 text-sm text-muted-foreground" aria-live="polite">
        {mine ? `${tp("votes", { count: 30 })} (${t("example")})` : t("try")}
      </p>
    </div>
  );
}

export function EventPiece() {
  const t = useTranslations("welcome.pieces.event");
  const te = useTranslations("events");
  const [going, setGoing] = useState(false);
  return (
    <div className="flex gap-5 border-s-[6px] border-gold ps-5">
      <div className="min-w-0 flex-1">
        <p className="text-xl font-semibold">{t("title")}</p>
        <p className="mt-1 text-muted-foreground">{t("when")}</p>
        <p className="mt-3 flex items-center gap-2 text-sm">
          <MapPin className="size-4 text-primary" aria-hidden />
          {t("place")}
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            aria-pressed={going}
            onClick={() => setGoing((g) => !g)}
            className={cn("flex h-11 items-center gap-2 rounded-md border px-5 font-semibold transition-colors", going ? "border-primary bg-primary text-primary-foreground" : "border-input hover:bg-secondary")}
          >
            <CalendarCheck className="size-4" aria-hidden />
            {te("rsvpGoing")}
          </motion.button>
          <span className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
            {te("going", { count: going ? 24 : 23 })}
          </span>
        </div>
      </div>
    </div>
  );
}

export function ChatPiece() {
  const t = useTranslations("welcome.pieces.chat");
  const lines = [
    { k: "one", who: t("salma") },
    { k: "two", who: t("omar") },
    { k: "three", who: null },
  ] as const;
  return (
    <div>
      <p className="mb-4 text-sm font-semibold text-muted-foreground">{t("group")}</p>
      <ol className="flex flex-col gap-3">
        {lines.map((l, i) => (
          <motion.li
            key={l.k}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ delay: i * 0.45, type: "spring", stiffness: 320, damping: 26 }}
            className={cn("flex items-end gap-2", !l.who && "justify-end")}
          >
            {l.who && <Avatar name={l.who} size={30} />}
            <div className={cn("max-w-[80%] rounded-[18px] px-4 py-2.5", l.who ? "rounded-es-md bg-secondary" : "rounded-ee-md bg-primary text-primary-foreground")}>
              {l.who && <p className="text-xs font-semibold text-muted-foreground">{l.who}</p>}
              <p>
                {t(l.k)}
                {!l.who && <Ticks tick="seen" className="ms-2 translate-y-0.5" />}
              </p>
            </div>
          </motion.li>
        ))}
      </ol>
    </div>
  );
}

export function PrivacyPiece() {
  const t = useTranslations("welcome.pieces.privacy");
  const [isPrivate, setPrivate] = useState(false);
  return (
    <div>
      <button
        type="button"
        role="switch"
        aria-checked={isPrivate}
        onClick={() => setPrivate((p) => !p)}
        className="flex w-full items-center gap-4 rounded-lg border border-border bg-card p-4 text-start"
      >
        <Lock className="size-5 shrink-0 text-primary" aria-hidden />
        <span className="flex-1">
          <span className="block font-semibold">{t("switch")}</span>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={String(isPrivate)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="block text-sm text-muted-foreground">
              {isPrivate ? t("on") : t("off")}
            </motion.span>
          </AnimatePresence>
        </span>
        <span aria-hidden className={cn("flex h-7 w-12 items-center rounded-full p-0.5 transition-colors", isPrivate ? "justify-end bg-primary" : "justify-start bg-input")}>
          <motion.span layout transition={{ type: "spring", stiffness: 600, damping: 32 }} className="size-6 rounded-full bg-card shadow-sm" />
        </span>
      </button>
      <ul className="mt-5 flex flex-col gap-3">
        <li className="flex items-center gap-3">
          <EyeOff className="size-5 shrink-0 text-primary" aria-hidden />
          {t("members")}
        </li>
        <li className="flex items-center gap-3">
          <ShieldBan className="size-5 shrink-0 text-primary" aria-hidden />
          {t("block")}
        </li>
      </ul>
    </div>
  );
}
