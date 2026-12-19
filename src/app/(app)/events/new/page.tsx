import { getTranslations } from "next-intl/server";
import { requireMember } from "@/server/viewer";
import { EVENT_CATEGORIES } from "@/server/events";
import { EventForm } from "@/components/events/event-form";
import { BackLink } from "@/components/shell/back-link";

export default async function NewEventPage() {
  const v = await requireMember();
  const t = await getTranslations("eventForm");
  return (
    <div className="mx-auto max-w-2xl px-4 py-4 md:py-8">
      <div className="mb-6 flex items-center gap-2">
        <BackLink fallback="/events" />
        <h1 className="text-xl font-bold">{t("newTitle")}</h1>
      </div>
      <EventForm
        categories={EVENT_CATEGORIES}
        mayOfficial={v.profile.canCreateOfficialEvents || v.profile.isAdmin}
        initial={{ title: "", description: "", category: "", place: "", startsAt: null, endsAt: null, capacity: null, coverUrl: null, isOfficial: false, isPinned: false }}
      />
    </div>
  );
}
