"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { motion } from "motion/react";
import { BellOff } from "lucide-react";
import type { ConversationSummary } from "@/server/messages";
import { listConversationsAction } from "@/actions/messages";
import { Avatar, EmptyState, GroupAvatar } from "@/components/ui/misc";
import { useLiveEvents } from "@/components/shell/use-live";
import { useMe } from "@/components/shell/app-shell";
import { cn } from "@/lib/utils";
import { Ticks } from "./ticks";

export function ConversationList({ initial }: { initial: ConversationSummary[] }) {
  const t = useTranslations("chat");
  const f = useFormatter();
  const now = useNow({ updateInterval: 60000 });
  const me = useMe();
  const pathname = usePathname();
  const [items, setItems] = useState(initial);

  useLiveEvents(
    useCallback((e) => {
      if (e.type === "conversations") listConversationsAction().then((r) => r.ok && setItems(r.data));
    }, []),
  );

  useEffect(() => {
    const refresh = () => listConversationsAction().then((r) => r.ok && setItems(r.data));
    window.addEventListener("oustians:conversations", refresh);
    return () => window.removeEventListener("oustians:conversations", refresh);
  }, []);

  if (!items.length)
    return (
      <EmptyState
        title={t("emptyTitle")}
        body={t("emptyBody")}
        action={
          <Link href="/search" className="mt-2 text-sm font-semibold text-primary hover:underline">
            {t("findPeople")}
          </Link>
        }
      />
    );

  const when = (iso: string) => {
    const d = new Date(iso);
    const sameDay = d.toDateString() === now.toDateString();
    return sameDay ? f.dateTime(d, "time") : f.dateTime(d, { day: "numeric", month: "short" });
  };

  return (
    <ul className="flex flex-col" aria-label={t("listLabel")}>
      {items.map((c) => {
        const active = pathname === `/messages/${c.id}`;
        const lm = c.lastMessage;
        return (
          <motion.li key={c.id} layout>
            <Link
              href={`/messages/${c.id}`}
              aria-current={active ? "page" : undefined}
              className={cn("flex items-center gap-3 rounded-md px-3 py-3 transition-colors hover:bg-secondary", active && "bg-secondary")}
            >
              {c.other ? <Avatar src={c.other.avatarUrl} name={c.other.name} size={48} /> : <GroupAvatar size={48} />}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className={cn("truncate", c.unread ? "font-bold" : "font-semibold")}>{c.other?.name ?? c.group?.title}</span>
                  {lm && <span className={cn("shrink-0 text-xs", c.unread ? "font-semibold text-primary" : "text-muted-foreground")}>{when(lm.createdAt)}</span>}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  {lm && lm.senderId === me.id && !lm.deleted && <Ticks tick={lm.tick} className="text-muted-foreground" />}
                  <span dir="auto" className={cn("truncate text-sm", c.unread ? "font-medium text-foreground" : "text-muted-foreground", lm?.deleted && "italic")}>
                    {lm && c.group && lm.senderId !== me.id && lm.senderName ? `${lm.senderName.split(" ")[0]}: ` : ""}
                    {lm ? (lm.deleted ? t("deletedMessage") : lm.body) : ""}
                  </span>
                  <span className="ms-auto flex shrink-0 items-center gap-1">
                    {c.muted && <BellOff className="size-3.5 text-muted-foreground" aria-label={t("mutedLabel")} />}
                    {c.unread > 0 && (
                      <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">
                        {c.unread > 99 ? "99+" : c.unread}
                      </motion.span>
                    )}
                  </span>
                </div>
              </div>
            </Link>
          </motion.li>
        );
      })}
    </ul>
  );
}
