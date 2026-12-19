"use client";

import Link from "next/link";
import { useState } from "react";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { motion } from "motion/react";
import { Bell, CalendarCheck, CircleCheck, MessageSquare, Presentation, ShieldAlert, UserPlus, Flame } from "lucide-react";
import type { NotificationDTO } from "@/server/notifications";
import { loadNotificationsAction, markReadAction } from "@/actions/notifications";
import { Avatar, EmptyState } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const ICON: Record<NotificationDTO["kind"], typeof Bell> = {
  connection_request: UserPlus,
  connection_accepted: UserPlus,
  post_reaction: Flame,
  comment: MessageSquare,
  comment_reply: MessageSquare,
  message: MessageSquare,
  group_invite: Presentation,
  group_joined: Presentation,
  event_update: CalendarCheck,
  account_approved: CircleCheck,
  account_rejected: ShieldAlert,
  moderation_warning: ShieldAlert,
};

export function NotificationList({ initial, hasMore: more }: { initial: NotificationDTO[]; hasMore: boolean }) {
  const t = useTranslations("notifications");
  const f = useFormatter();
  const now = useNow({ updateInterval: 60000 });
  const [items, setItems] = useState(initial);
  const [hasMore, setHasMore] = useState(more);
  const [loading, setLoading] = useState(false);

  if (!items.length) return <EmptyState icon={<Bell className="size-6" aria-hidden />} title={t("emptyTitle")} body={t("emptyBody")} />;

  const today = items.filter((n) => now.getTime() - new Date(n.createdAt).getTime() < 86400000);
  const earlier = items.filter((n) => !today.includes(n));

  const row = (n: NotificationDTO, i: number) => {
    const Icon = ICON[n.kind];
    const name = n.actor?.name ?? "";
    const title = typeof n.data?.title === "string" ? n.data.title : "";
    const reaction = typeof n.data?.reaction === "string" ? n.data.reaction : "fire";
    const text = t.rich(`kind.${n.kind}${n.kind === "event_update" && n.data?.cancelled ? "_cancelled" : ""}`, {
      name,
      title,
      reaction: t(`reaction.${reaction}`),
      b: (c) => <strong className="font-semibold">{c}</strong>,
    });
    return (
      <motion.li key={n.id} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 10) * 0.025 }}>
        <Link
          href={n.href}
          onClick={() => !n.read && void markReadAction(n.id)}
          className={cn("flex items-start gap-3 rounded-md px-3 py-3 transition-colors hover:bg-secondary", !n.read && "bg-primary/[0.06]")}
        >
          <span className="relative shrink-0">
            {n.actor ? (
              <Avatar src={n.actor.avatarUrl} name={n.actor.name} size={44} />
            ) : (
              <span className="grid size-11 place-items-center rounded-full bg-secondary text-primary">
                <Icon className="size-5" aria-hidden />
              </span>
            )}
            {n.actor && (
              <span className="absolute -bottom-1 -end-1 grid size-5 place-items-center rounded-full border-2 border-background bg-primary text-primary-foreground">
                <Icon className="size-3" aria-hidden />
              </span>
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] leading-snug">{text}</span>
            <span className={cn("mt-0.5 block text-xs", n.read ? "text-muted-foreground" : "font-semibold text-primary")}>{f.relativeTime(new Date(Math.min(new Date(n.createdAt).getTime(), now.getTime())), now)}</span>
          </span>
          {!n.read && <span className="mt-2 size-2.5 shrink-0 rounded-full bg-primary" aria-label={t("unread")} />}
        </Link>
      </motion.li>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {today.length > 0 && (
        <section>
          <h2 className="mb-1 px-3 text-sm font-semibold text-muted-foreground">{t("today")}</h2>
          <ul>{today.map(row)}</ul>
        </section>
      )}
      {earlier.length > 0 && (
        <section>
          <h2 className="mb-1 px-3 text-sm font-semibold text-muted-foreground">{t("earlier")}</h2>
          <ul>{earlier.map(row)}</ul>
        </section>
      )}
      {hasMore && (
        <Button
          variant="outline"
          loading={loading}
          onClick={async () => {
            setLoading(true);
            const r = await loadNotificationsAction(items.at(-1)!.createdAt);
            setLoading(false);
            if (r.ok) {
              setItems((c) => [...c, ...r.data.items]);
              setHasMore(r.data.hasMore);
            }
          }}
        >
          {t("more")}
        </Button>
      )}
    </div>
  );
}
