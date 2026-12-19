"use client";

import Link from "next/link";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { motion } from "motion/react";
import { CalendarClock } from "lucide-react";
import type { GroupDTO } from "@/server/groups";
import { Avatar } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import { GroupInviteButtons } from "./group-controls";

export function GroupCard({ g }: { g: GroupDTO }) {
  const t = useTranslations("groups");
  const f = useFormatter();
  const now = useNow({ updateInterval: 60000 });
  const owner = g.members.find((m) => m.owner);
  const soon = g.deadline && new Date(g.deadline).getTime() - now.getTime() < 3 * 86400000 && new Date(g.deadline) > now;
  return (
    <motion.article layout className={cn("rounded-lg border bg-card p-4 shadow-sm", g.myStatus === "invited" ? "border-primary/50" : "border-border", g.archived && "opacity-60")}>
      <Link href={`/groups/${g.id}`} className="block">
        <p className="text-sm font-medium text-primary">{g.subject}</p>
        <h3 className="mt-0.5 text-lg font-semibold leading-snug">{g.title}</h3>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="flex -space-x-2 rtl:space-x-reverse">
              {g.members
                .filter((m) => m.status === "active")
                .slice(0, 5)
                .map((m) => (
                  <span key={m.id} className="rounded-full ring-2 ring-card">
                    <Avatar src={m.avatarUrl} name={m.name} size={28} />
                  </span>
                ))}
            </div>
            <span className="text-sm text-muted-foreground">{t("membersCount", { count: g.activeCount })}</span>
          </div>
          {g.deadline && (
            <span className={cn("flex items-center gap-1 text-sm", soon ? "font-semibold text-gold-foreground" : "text-muted-foreground")}>
              <CalendarClock className="size-4" aria-hidden />
              {f.relativeTime(new Date(g.deadline), now)}
            </span>
          )}
        </div>
      </Link>
      {g.myStatus === "invited" && (
        <div className="mt-4 border-t border-border pt-3">
          <p className="mb-2 text-sm">{t("invitedBy", { name: owner?.name ?? "" })}</p>
          <GroupInviteButtons groupId={g.id} />
        </div>
      )}
    </motion.article>
  );
}
