"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { motion } from "motion/react";
import { CalendarCheck, Star } from "lucide-react";
import { rsvpAction } from "@/actions/events";
import { useErrorText } from "@/components/auth/use-error-text";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

export function RsvpControl({
  eventId,
  initial,
  counts,
  full,
  disabled,
}: {
  eventId: string;
  initial: "going" | "interested" | null;
  counts: { going: number; interested: number };
  full: boolean;
  disabled?: boolean;
}) {
  const t = useTranslations("events");
  const errorText = useErrorText();
  const [mine, setMine] = useState(initial);
  const [c, setC] = useState(counts);
  const [pending, start] = useTransition();

  const choose = (s: "going" | "interested") => {
    const next = mine === s ? null : s;
    const prev = { mine, c };
    setMine(next);
    setC((x) => ({
      going: x.going + (next === "going" ? 1 : 0) - (mine === "going" ? 1 : 0),
      interested: x.interested + (next === "interested" ? 1 : 0) - (mine === "interested" ? 1 : 0),
    }));
    start(async () => {
      const res = await rsvpAction({ eventId, status: next });
      if (!res.ok) {
        setMine(prev.mine);
        setC(prev.c);
        return toast.error(errorText(res.error) ?? "");
      }
      setC(res.data);
      if (next === "going") toast.success(t("goingToast"));
    });
  };

  const btn = (s: "going" | "interested", Icon: typeof Star, label: string, n: number) => (
    <motion.button
      type="button"
      whileTap={{ scale: 0.96 }}
      onClick={() => choose(s)}
      disabled={disabled || pending || (s === "going" && full && mine !== "going")}
      aria-pressed={mine === s}
      className={cn(
        "flex h-12 flex-1 items-center justify-center gap-2 rounded-md border font-semibold transition-colors disabled:opacity-50",
        mine === s ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-secondary",
      )}
    >
      <Icon className="size-5" aria-hidden />
      {label}
      <span className="tabular-nums opacity-80">{n}</span>
    </motion.button>
  );

  return (
    <div className="flex gap-2">
      {btn("going", CalendarCheck, full && mine !== "going" ? t("full") : t("rsvpGoing"), c.going)}
      {btn("interested", Star, t("rsvpInterested"), c.interested)}
    </div>
  );
}
