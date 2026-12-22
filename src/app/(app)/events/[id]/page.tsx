import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { CalendarClock, MapPin, Pencil, Users } from "lucide-react";
import { requireMember } from "@/server/viewer";
import { eventAttendees, getEvent } from "@/server/events";
import { RsvpControl } from "@/components/events/rsvp";
import { EventActions } from "@/components/events/event-actions";
import { Avatar, RoleBadge } from "@/components/ui/misc";
import { RichText } from "@/components/ui/rich-text";
import { ShareButton } from "@/components/share/share-button";
import { BackLink } from "@/components/shell/back-link";

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const v = await requireMember();
  const e = await getEvent(v.user.id, id, v.profile.isAdmin);
  if (!e) notFound();
  const t = await getTranslations("events");
  const f = await getFormatter();
  const attendees = await eventAttendees(v.user.id, e.id);
  const full = e.capacity !== null && e.goingCount >= e.capacity;
  const past = new Date(e.endsAt ?? new Date(new Date(e.startsAt).getTime() + 3 * 3600000)) < new Date();
  return (
    <article className="mx-auto max-w-3xl pb-10">
      <div className="relative">
        {e.coverUrl ? (
          <div className="relative aspect-[16/8] bg-muted md:mt-6 md:overflow-hidden md:rounded-lg">
            <Image src={e.coverUrl} alt="" fill className="object-cover" priority unoptimized />
          </div>
        ) : (
          <div className="h-24 bg-gradient-to-br from-primary/90 to-primary md:mt-6 md:rounded-lg" aria-hidden />
        )}
        <div className="absolute start-3 top-3 rounded-full bg-background/80 backdrop-blur">
          <BackLink fallback="/events" />
        </div>
      </div>
      <div className="px-4 md:px-0">
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {e.isOfficial && <RoleBadge kind="official" />}
          <span className="text-sm font-medium text-muted-foreground">{t(`categories.${e.category}`)}</span>
          {e.cancelled && <span className="rounded-full bg-destructive-surface px-2.5 py-0.5 text-sm font-semibold text-destructive">{t("cancelled")}</span>}
        </div>
        <h1 className="mt-2 text-3xl font-bold leading-tight tracking-tight">{e.title}</h1>
        <dl className="mt-5 flex flex-col gap-3">
          <div className="flex items-start gap-3">
            <dt className="sr-only">{t("when")}</dt>
            <CalendarClock className="mt-0.5 size-5 text-primary" aria-hidden />
            <dd>
              {f.dateTime(new Date(e.startsAt), "long")}
              {e.endsAt && <span className="text-muted-foreground"> – {f.dateTime(new Date(e.endsAt), "time")}</span>}
            </dd>
          </div>
          <div className="flex items-start gap-3">
            <dt className="sr-only">{t("where")}</dt>
            <MapPin className="mt-0.5 size-5 text-primary" aria-hidden />
            <dd>{e.place}</dd>
          </div>
          <div className="flex items-start gap-3">
            <dt className="sr-only">{t("attendance")}</dt>
            <Users className="mt-0.5 size-5 text-primary" aria-hidden />
            <dd>
              {t("going", { count: e.goingCount })}
              {e.capacity !== null && <span className="text-muted-foreground"> · {t("capacity", { count: e.capacity })}</span>}
            </dd>
          </div>
        </dl>
        {!e.cancelled && !past && (
          <div className="mt-6">
            <RsvpControl eventId={e.id} initial={e.myRsvp} counts={{ going: e.goingCount, interested: e.interestedCount }} full={full} />
          </div>
        )}
        {e.description && (
          <section className="mt-8">
            <h2 className="mb-2 font-semibold">{t("about")}</h2>
            <p dir="auto" className="whitespace-pre-wrap leading-relaxed">
              <RichText text={e.description} className="text-primary" />
            </p>
          </section>
        )}
        <section className="mt-8">
          <h2 className="mb-3 font-semibold">{t("organizer")}</h2>
          <Link href={`/u/${e.creator.handle}`} className="inline-flex items-center gap-3 rounded-md p-1 hover:bg-secondary">
            <Avatar src={e.creator.avatarUrl} name={e.creator.name} size={40} />
            <span>
              <span className="block font-medium">{e.creator.name}</span>
              {e.creator.organizer && <RoleBadge kind="organizer" />}
            </span>
          </Link>
        </section>
        {attendees.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-3 font-semibold">{t("whoGoing")}</h2>
            <ul className="flex flex-wrap gap-2">
              {attendees.map((a) => (
                <li key={a.id}>
                  <Link href={`/u/${a.handle}`} title={a.name}>
                    <Avatar src={a.avatarUrl} name={a.name} size={40} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="mt-10 flex flex-wrap gap-2 border-t border-border pt-4">
          {e.canEdit && !e.cancelled && (
            <Link href={`/events/${e.id}/edit`} className="flex h-10 items-center gap-2 rounded-md border border-border px-4 text-sm font-semibold hover:bg-secondary">
              <Pencil className="size-4" aria-hidden />
              {t("edit")}
            </Link>
          )}
          <ShareButton path={`/events/${e.id}`} label={t("share")} showLabel className="h-10 rounded-md border border-border px-4 text-sm font-semibold !text-foreground" />
          <EventActions eventId={e.id} canEdit={e.canEdit && !e.cancelled} />
        </div>
      </div>
    </article>
  );
}
