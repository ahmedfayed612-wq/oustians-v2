"use client";

import { useState, useTransition } from "react";
import { useFormatter, useLocale, useNow, useTranslations } from "next-intl";
import { motion } from "motion/react";
import { Check } from "lucide-react";
import { voteAction } from "@/actions/feed";
import type { PollDTO } from "@/server/feed";
import { toast } from "@/components/ui/toast";
import { useErrorText } from "@/components/auth/use-error-text";
import { cn } from "@/lib/utils";

/** The choices of a poll. Percentages grow in once there is something to show. */
export function PollOptions({ options, total, mine, disabled, onVote, label }: { options: PollDTO["options"]; total: number; mine: string | null; disabled?: boolean; onVote: (id: string) => void; label: string }) {
  const t = useTranslations("poll");
  const f = useFormatter();
  const best = Math.max(...options.map((o) => o.votes ?? 0));
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-col gap-2">
      {options.map((o) => {
        const shown = o.votes !== null;
        const share = shown && total ? o.votes! / total : 0;
        const chosen = mine === o.id;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={chosen}
            disabled={disabled}
            onClick={() => onVote(o.id)}
            className={cn(
              "relative isolate flex min-h-11 w-full items-center gap-3 overflow-hidden rounded-md border px-3.5 py-2 text-start text-[15px] transition-colors",
              chosen ? "border-primary" : "border-border",
              disabled ? "cursor-default" : "hover:border-primary",
            )}
          >
            {shown && (
              <motion.span
                aria-hidden
                className={cn("absolute inset-y-0 start-0 -z-10", chosen ? "bg-primary/20" : "bg-secondary")}
                initial={{ width: 0 }}
                animate={{ width: `${share * 100}%` }}
                transition={{ type: "spring", stiffness: 140, damping: 24 }}
              />
            )}
            <span aria-hidden className={cn("grid size-5 shrink-0 place-items-center rounded-full border-2", chosen ? "border-primary bg-primary text-primary-foreground" : "border-input", disabled && !chosen && "opacity-0")}>
              {chosen && (
                <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 600, damping: 20 }}>
                  <Check className="size-3.5" strokeWidth={3} />
                </motion.span>
              )}
            </span>
            <span dir="auto" className={cn("min-w-0 flex-1 break-words text-start", shown && total > 0 && o.votes === best && "font-semibold")}>
              {o.label}
            </span>
            {shown && (
              <span className="shrink-0 text-sm font-semibold tabular-nums">
                {f.number(share, { style: "percent", maximumFractionDigits: 0 })}
                <span className="sr-only"> {t("votes", { count: o.votes! })}</span>
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Poll({ postId, initial, question, mine }: { postId: string; initial: PollDTO; question: string; mine: boolean }) {
  const t = useTranslations("poll");
  const f = useFormatter();
  const locale = useLocale();
  const now = useNow({ updateInterval: 60000 });
  const errorText = useErrorText();
  const [poll, setPoll] = useState(initial);
  const [pending, start] = useTransition();
  const closed = poll.closed || new Date(poll.endsAt) <= now;

  const vote = (optionId: string) => {
    if (optionId === poll.myOption || pending) return;
    const before = poll;
    setPoll({ ...poll, myOption: optionId });
    start(async () => {
      const r = await voteAction({ postId, optionId });
      if (!r.ok || !r.data) {
        setPoll(before);
        return void toast.error(errorText(r.ok ? "unexpected" : r.error) ?? "");
      }
      setPoll(r.data);
    });
  };

  return (
    <div className="mt-3">
      <PollOptions options={poll.options} total={poll.total} mine={poll.myOption} disabled={closed} onVote={vote} label={question} />
      <p className="mt-2 text-sm text-muted-foreground" aria-live="polite" lang={locale}>
        {t("votes", { count: poll.total })}
        {locale === "ar" ? "، " : ", "}
        {closed ? t("closed") : t("ends", { when: f.relativeTime(new Date(poll.endsAt), now) })}
      </p>
      {!closed && poll.myOption === null && !mine && <p className="text-sm text-muted-foreground">{t("voteToSee")}</p>}
    </div>
  );
}
