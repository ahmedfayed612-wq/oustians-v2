"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { Check, X } from "lucide-react";
import { dismissChecklistAction } from "@/actions/profile";
import type { Progress } from "@/server/onboarding";
import { cn } from "@/lib/utils";

export function OnboardingChecklist({ progress }: { progress: Progress }) {
  const t = useTranslations("checklist");
  const [hidden, setHidden] = useState(false);
  const [, start] = useTransition();
  const items = [
    { key: "avatar", done: progress.avatar, href: "/settings" },
    { key: "bio", done: progress.bio, href: "/settings" },
    { key: "connections", done: progress.connections >= 3, href: "/search", n: progress.connections },
    { key: "post", done: progress.posted, href: "/compose" },
    { key: "rsvp", done: progress.rsvp, href: "/events" },
  ];
  const doneCount = items.filter((i) => i.done).length;
  return (
    <AnimatePresence>
      {!hidden && (
        <motion.section
          exit={{ opacity: 0, height: 0 }}
          aria-labelledby="checklist-h"
          className="relative overflow-hidden rounded-lg border border-border bg-card p-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="checklist-h" className="font-semibold">
                {t("title")}
              </h2>
              <p className="text-sm text-muted-foreground">{t("progress", { done: doneCount, total: items.length })}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setHidden(true);
                start(() => dismissChecklistAction().then(() => undefined));
              }}
              aria-label={t("dismiss")}
              className="-me-2 -mt-1 grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-secondary"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-secondary">
            <motion.div className="h-full rounded-full bg-primary" initial={{ width: 0 }} animate={{ width: `${(doneCount / items.length) * 100}%` }} transition={{ duration: 0.8 }} />
          </div>
          <ol className="mt-3 flex flex-col">
            {items.map((i) => (
              <li key={i.key}>
                <Link href={i.href} className="flex items-center gap-3 rounded-md px-1 py-2 hover:bg-secondary">
                  <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border-2", i.done ? "border-primary bg-primary text-primary-foreground" : "border-border")}>
                    {i.done && <Check className="size-3.5" aria-hidden />}
                  </span>
                  <span className={cn("text-sm", i.done && "text-muted-foreground line-through")}>
                    {t(i.key, { n: i.n ?? 0 })}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
