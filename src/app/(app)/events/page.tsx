import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { CalendarPlus } from "lucide-react";
import { requireMember } from "@/server/viewer";
import { EVENT_CATEGORIES, listEvents } from "@/server/events";
import { EventCard } from "@/components/events/event-card";
import { EmptyState } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

export async function generateMetadata() {
  const t = await getTranslations("events");
  return { title: t("title") };
}

export default async function EventsPage({ searchParams }: { searchParams: Promise<{ c?: string; s?: string }> }) {
  const v = await requireMember();
  const t = await getTranslations("events");
  const sp = await searchParams;
  const category = EVENT_CATEGORIES.includes(sp.c as (typeof EVENT_CATEGORIES)[number]) ? sp.c : undefined;
  const scope = sp.s === "mine" || sp.s === "past" || sp.s === "foryou" ? sp.s : "upcoming";
  const events = await listEvents(v.user.id, v.campus.id, { category, scope, isAdmin: v.profile.isAdmin });
  const official = events.filter((e) => e.isOfficial && e.isPinned && scope === "upcoming" && !category);
  const rest = events.filter((e) => !official.includes(e));
  const href = (o: { c?: string; s?: string }) => {
    const q = new URLSearchParams();
    if (o.c) q.set("c", o.c);
    if (o.s && o.s !== "upcoming") q.set("s", o.s);
    const s = q.toString();
    return s ? `/events?${s}` : "/events";
  };
  return (
    <div className="mx-auto max-w-3xl px-4 py-4 md:px-6 md:py-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>
        <Link href="/events/new" className="flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">
          <CalendarPlus className="size-4" aria-hidden />
          {t("create")}
        </Link>
      </div>
      <nav className="mt-4 flex gap-1 rounded-md bg-secondary p-1" aria-label={t("scopeLabel")}>
        {(["upcoming", "foryou", "mine", "past"] as const).map((s) => (
          <Link
            key={s}
            href={href({ c: category, s })}
            aria-current={scope === s ? "page" : undefined}
            className={cn("flex-1 rounded-sm py-2 text-center text-sm font-medium", scope === s ? "bg-card shadow-sm" : "text-muted-foreground")}
          >
            {t(`scope.${s}`)}
          </Link>
        ))}
      </nav>
      <nav className="scrollbar-none -mx-4 mt-3 flex gap-2 overflow-x-auto px-4" aria-label={t("categoryLabel")}>
        <Link href={href({ s: scope })} aria-current={!category ? "page" : undefined} className={cn("shrink-0 rounded-full border px-3.5 py-1.5 text-sm", !category ? "border-primary bg-primary text-primary-foreground" : "border-border")}>
          {t("all")}
        </Link>
        {EVENT_CATEGORIES.map((c) => (
          <Link
            key={c}
            href={href({ c, s: scope })}
            aria-current={category === c ? "page" : undefined}
            className={cn("shrink-0 rounded-full border px-3.5 py-1.5 text-sm", category === c ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-secondary")}
          >
            {t(`categories.${c}`)}
          </Link>
        ))}
      </nav>
      {official.length > 0 && (
        <section className="mt-6" aria-labelledby="official-h">
          <h2 id="official-h" className="mb-3 font-semibold">
            {t("officialPinned")}
          </h2>
          <ul className="flex flex-col gap-4">
            {official.map((e) => (
              <li key={e.id}>
                <EventCard e={e} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="mt-6">
        {rest.length === 0 && official.length === 0 ? (
          <EmptyState
            title={t(`empty.${scope}`)}
            body={t("emptyBody")}
            action={
              <Link href="/events/new" className="mt-2 text-sm font-semibold text-primary hover:underline">
                {t("create")}
              </Link>
            }
          />
        ) : (
          <ul className="flex flex-col gap-4">
            {rest.map((e) => (
              <li key={e.id}>
                <EventCard e={e} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
