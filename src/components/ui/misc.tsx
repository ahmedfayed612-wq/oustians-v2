"use client";

import Image from "next/image";
import { motion } from "motion/react";
import { BadgeCheck, CalendarCheck, ShieldCheck, WifiOff, RefreshCw, Presentation } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { RoofMark } from "@/components/brand";
import { Button } from "./button";

// ---------------------------------------------------------------------------
// Avatar with optional story ring
// ---------------------------------------------------------------------------
const palette = ["#0D5357", "#3C6E71", "#6B5B2E", "#2F5D50", "#4A4E69", "#7A4E3A"];

export function Avatar({
  src,
  name,
  size = 40,
  ring,
  className,
}: {
  src?: string | null;
  name?: string | null;
  size?: number;
  ring?: "unseen" | "seen" | null;
  className?: string;
}) {
  const initials = (name ?? "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
  const color = palette[(name ?? "").split("").reduce((a, c) => a + c.charCodeAt(0), 0) % palette.length];
  const inner = (
    <span
      className="relative grid shrink-0 place-items-center overflow-hidden rounded-full font-semibold text-white"
      style={{ width: size, height: size, background: color, fontSize: Math.max(11, size * 0.38) }}
    >
      {src ? (
        <Image src={src} alt="" fill sizes={`${size}px`} className="object-cover" unoptimized />
      ) : (
        <span aria-hidden>{initials}</span>
      )}
    </span>
  );
  if (!ring) return <span className={cn("inline-flex", className)}>{inner}</span>;
  return (
    <span
      className={cn(
        "inline-flex rounded-full p-[2.5px]",
        ring === "unseen" ? "bg-[conic-gradient(from_210deg,var(--gold),var(--primary),var(--gold))]" : "bg-border",
        className,
      )}
    >
      <span className="rounded-full bg-background p-[2px]">{inner}</span>
    </span>
  );
}

/** Stands in for a face on a presentation group's chat. */
export function GroupAvatar({ size = 40 }: { size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-full bg-secondary text-primary" style={{ width: size, height: size }} aria-hidden>
      <Presentation style={{ width: size * 0.45, height: size * 0.45 }} />
    </span>
  );
}

// ---------------------------------------------------------------------------
// Badges (display only; permissions come from server roles)
// ---------------------------------------------------------------------------
export function RoleBadge({ kind }: { kind: "verified" | "organizer" | "faculty" | "staff" | "official" | "admin" }) {
  const t = useTranslations("badges");
  const Icon = kind === "organizer" || kind === "official" ? CalendarCheck : kind === "admin" ? ShieldCheck : BadgeCheck;
  const gold = kind === "organizer" || kind === "official" || kind === "verified";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium",
        gold ? "border-gold/50 bg-gold-surface text-gold-foreground" : "border-border bg-secondary text-foreground",
      )}
    >
      <Icon aria-hidden className={cn("size-3.5", gold && "text-gold")} />
      {t(kind)}
    </span>
  );
}

export function VerifiedTick({ className }: { className?: string }) {
  const t = useTranslations("badges");
  return <BadgeCheck aria-label={t("verified")} className={cn("size-4 shrink-0 fill-gold text-card", className)} />;
}

// ---------------------------------------------------------------------------
// The four states
// ---------------------------------------------------------------------------
export function EmptyState({
  title,
  body,
  action,
  icon,
}: {
  title: string;
  body?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center gap-3 px-6 py-14 text-center"
    >
      <div className="grid size-16 place-items-center rounded-full bg-secondary text-primary">
        {icon ?? <RoofMark className="h-7 w-8" />}
      </div>
      <h3 className="text-lg font-semibold">{title}</h3>
      {body && <p className="max-w-sm text-sm text-muted-foreground">{body}</p>}
      {action}
    </motion.div>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  const t = useTranslations("states");
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <h3 className="text-lg font-semibold">{t("errorTitle")}</h3>
      <p className="max-w-sm text-sm text-muted-foreground">{message ?? t("errorBody")}</p>
      {onRetry && (
        <Button variant="outline" onClick={onRetry}>
          <RefreshCw className="size-4" aria-hidden />
          {t("retry")}
        </Button>
      )}
    </div>
  );
}

export function OfflineBanner() {
  const t = useTranslations("states");
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return (
    <motion.div
      initial={false}
      animate={{ height: offline ? "auto" : 0, opacity: offline ? 1 : 0 }}
      className="overflow-hidden bg-inverse text-inverse-foreground"
      role="status"
      aria-hidden={!offline}
    >
      <p className="flex items-center justify-center gap-2 px-4 py-2 text-sm">
        <WifiOff className="size-4" aria-hidden />
        {t("offline")}
      </p>
    </motion.div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skeleton", className)} />;
}

export function PostSkeleton() {
  return (
    <div className="rounded-lg border border-border bg-card p-4" aria-hidden>
      <div className="flex items-center gap-3">
        <Skeleton className="size-10 rounded-full" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-3.5 w-32" />
          <Skeleton className="h-3 w-20" />
        </div>
      </div>
      <Skeleton className="mt-4 h-3.5 w-full" />
      <Skeleton className="mt-2 h-3.5 w-4/5" />
      <Skeleton className="mt-4 aspect-[16/10] w-full rounded-md" />
    </div>
  );
}
