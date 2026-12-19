import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireMember } from "@/server/viewer";
import { EVENT_CATEGORIES, getEvent } from "@/server/events";
import { EventForm } from "@/components/events/event-form";
import { BackLink } from "@/components/shell/back-link";

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const v = await requireMember();
  const e = await getEvent(v.user.id, id, v.profile.isAdmin);
  if (!e || !e.canEdit || e.cancelled) notFound();
  const t = await getTranslations("eventForm");
  return (
    <div className="mx-auto max-w-2xl px-4 py-4 md:py-8">
      <div className="mb-6 flex items-center gap-2">
        <BackLink fallback={`/events/${id}`} />
        <h1 className="text-xl font-bold">{t("editTitle")}</h1>
      </div>
      <EventForm categories={EVENT_CATEGORIES} mayOfficial={v.profile.canCreateOfficialEvents || v.profile.isAdmin} initial={e} />
    </div>
  );
}
