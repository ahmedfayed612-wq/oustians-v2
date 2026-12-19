"use client";

import Image from "next/image";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { motion } from "motion/react";
import { MapPin, Users } from "lucide-react";
import type { EventDTO } from "@/server/events";
import { RoleBadge } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

/** Date block: the day number is the anchor a student scans for. */
export function DateBlock({ iso, className }: { iso: string; className?: string }) {
  const f = useFormatter();
  const d = new Date(iso);
  return (
    <div className={cn("flex w-14 shrink-0 flex-col items-center rounded-md bg-secondary py-2 text-primary", className)}>
      <span className="text-xs font-medium">{f.dateTime(d, { month: "short" })}</span>
      <span className="text-2xl font-bold leading-none tabular-nums">{f.dateTime(d, { day: "numeric" })}</span>
      <span className="mt-0.5 text-[11px] text-muted-foreground">{f.dateTime(d, { weekday: "short" })}</span>
    </div>
  );
}

export function EventCard({ e, compact }: { e: EventDTO; compact?: boolean }) {
  const t = useTranslations("events");
  const f = useFormatter();
  if (compact)
    return (
      <Link href={`/events/${e.id}`} className="flex items-center gap-3 rounded-md p-2 transition-colors hover:bg-secondary">
        <DateBlock iso={e.startsAt} className="w-12 py-1.5 [&>span:nth-child(2)]:text-xl" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{e.title}</p>
          <p className="truncate text-xs text-muted-foreground">
            {f.dateTime(new Date(e.startsAt), "time")} · {e.place}
          </p>
        </div>
      </Link>
    );
  return (
    <motion.article layout whileHover={{ y: -2 }} className={cn("overflow-hidden rounded-lg border bg-card shadow-sm", e.isOfficial ? "border-gold/50" : "border-border")}>
      <Link href={`/events/${e.id}`} className="block">
        {e.coverUrl && (
          <div className="relative aspect-[16/7] bg-muted">
            <Image src={e.coverUrl} alt="" fill className="object-cover" sizes="(min-width:768px) 640px, 100vw" unoptimized />
          </div>
        )}
        <div className="flex gap-4 p-4">
          <DateBlock iso={e.startsAt} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {e.isOfficial && <RoleBadge kind="official" />}
              <span className="text-xs font-medium text-muted-foreground">{t(`categories.${e.category}`)}</span>
              {e.cancelled && <span className="rounded-full bg-destructive-surface px-2 py-0.5 text-xs font-semibold text-destructive">{t("cancelled")}</span>}
            </div>
            <h3 className={cn("mt-1 text-lg font-semibold leading-snug", e.cancelled && "line-through opacity-70")}>{e.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{f.dateTime(new Date(e.startsAt), "long")}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <MapPin className="size-4" aria-hidden />
                {e.place}
              </span>
              <span className="flex items-center gap-1">
                <Users className="size-4" aria-hidden />
                {t("going", { count: e.goingCount })}
              </span>
              {e.myRsvp && <span className="font-medium text-primary">{t(`you.${e.myRsvp}`)}</span>}
            </div>
          </div>
        </div>
      </Link>
    </motion.article>
  );
}
