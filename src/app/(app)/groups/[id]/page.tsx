import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { CalendarClock, ChevronLeft, Crown, MessageCircle, MessagesSquare } from "lucide-react";
import { requireMember } from "@/server/viewer";
import { getGroup, invitableConnections } from "@/server/groups";
import { Avatar } from "@/components/ui/misc";
import { BackLink } from "@/components/shell/back-link";
import { GroupFooter, GroupInviteButtons, InvitePicker, MemberMenu } from "@/components/groups/group-controls";

export default async function GroupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const v = await requireMember();
  const max = v.campus.settings.groupMaxInvites;
  const g = await getGroup(v.user.id, id, max);
  if (!g) notFound();
  const t = await getTranslations("groups");
  const f = await getFormatter();
  const isOwner = g.myStatus === "owner";
  const taken = g.members.filter((m) => !m.owner).length;
  const candidates = isOwner && !g.archived ? await invitableConnections(v.user.id, id) : [];
  return (
    <div className="mx-auto max-w-2xl px-4 py-4 md:py-8">
      <div className="mb-4 flex items-center gap-2">
        <BackLink fallback="/groups" />
      </div>
      <p className="font-medium text-primary">{g.subject}</p>
      <h1 className="mt-1 text-3xl font-bold leading-tight tracking-tight">{g.title}</h1>
      {g.deadline && (
        <p className="mt-3 flex items-center gap-2 text-muted-foreground">
          <CalendarClock className="size-5" aria-hidden />
          {t("deadline", { date: f.dateTime(new Date(g.deadline), "long") })}
        </p>
      )}
      {g.archived && <p className="mt-3 rounded-md bg-secondary px-3 py-2 text-sm">{t("archivedNote")}</p>}
      {g.myStatus === "invited" && (
        <div className="mt-5 rounded-lg border border-primary/40 bg-secondary p-4">
          <p className="mb-3 font-medium">{t("youreInvited")}</p>
          <GroupInviteButtons groupId={g.id} />
        </div>
      )}
      {g.chat && (
        <Link href={`/messages/${g.chat.id}`} className="mt-6 flex items-center gap-3 rounded-lg bg-primary p-4 text-primary-foreground transition-colors hover:bg-primary-hover">
          <MessagesSquare className="size-6 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{t("openChat")}</span>
            <span className="block text-sm opacity-85">{t("openChatBody")}</span>
          </span>
          {g.chat.unread > 0 && (
            <span className="grid h-6 min-w-6 place-items-center rounded-full bg-primary-foreground px-2 text-sm font-bold text-primary tabular-nums">
              {g.chat.unread}
              <span className="sr-only"> {t("unread")}</span>
            </span>
          )}
          <ChevronLeft className="size-5 shrink-0 ltr:rotate-180" aria-hidden />
        </Link>
      )}
      <section className="mt-8" aria-labelledby="members-h">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="members-h" className="font-semibold">
            {t("members")} <span className="font-normal text-muted-foreground tabular-nums">{t("capacity", { taken, max })}</span>
          </h2>
          {isOwner && !g.archived && <InvitePicker groupId={g.id} candidates={candidates} room={max - taken} />}
        </div>
        <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden>
          <div className="h-full rounded-full bg-primary transition-[width] duration-700" style={{ width: `${Math.min(100, (taken / max) * 100)}%` }} />
        </div>
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-card">
          {g.members.map((m) => (
            <li key={m.id} className="flex items-center gap-3 p-3">
              <Link href={`/u/${m.handle}`} className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar src={m.avatarUrl} name={m.name} size={40} />
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <span className="truncate">{m.name}</span>
                    {m.owner && <Crown className="size-4 text-gold" aria-label={t("owner")} />}
                  </span>
                  <span className="block text-xs text-muted-foreground">{m.owner ? t("owner") : m.status === "invited" ? t("pending") : t("member")}</span>
                </span>
              </Link>
              {m.id !== v.user.id && (
                <Link href={`/messages/new?to=${m.id}`} className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-secondary" aria-label={t("messageMember", { name: m.name })}>
                  <MessageCircle className="size-4" aria-hidden />
                </Link>
              )}
              {isOwner && !m.owner && !g.archived && <MemberMenu groupId={g.id} userId={m.id} name={m.name} active={m.status === "active"} />}
            </li>
          ))}
        </ul>
      </section>
      {g.myStatus !== "invited" && (
        <div className="mt-8 border-t border-border pt-4">
          <GroupFooter groupId={g.id} owner={isOwner} archived={g.archived} />
        </div>
      )}
    </div>
  );
}
