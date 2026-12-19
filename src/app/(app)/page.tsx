import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requireMember } from "@/server/viewer";
import { getFeed, getSuggestions } from "@/server/feed";
import { getStoryGroups } from "@/server/stories";
import { listEvents } from "@/server/events";
import { signedUrl } from "@/server/storage";
import { FeedList } from "@/components/feed/feed-list";
import { StoryTray } from "@/components/stories/stories";
import { SuggestionList, SuggestionRow } from "@/components/people/suggestions";
import { EventCard } from "@/components/events/event-card";
import { OnboardingChecklist } from "@/components/profile/onboarding-checklist";
import { Avatar, EmptyState } from "@/components/ui/misc";
import { onboardingProgress } from "@/server/onboarding";

export default async function HomePage() {
  const v = await requireMember();
  const t = await getTranslations("home");
  const [feed, suggestions, stories, events, avatarUrl, progress] = await Promise.all([
    getFeed(v.user.id, v.campus.id, null),
    getSuggestions(v.user.id, 8),
    getStoryGroups(v.user.id),
    listEvents(v.user.id, v.campus.id, { limit: 4 }),
    signedUrl(v.profile.avatarKey),
    onboardingProgress(v),
  ]);
  const name = v.profile.displayName ?? "";
  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-4 py-4 md:px-6 md:py-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="mx-auto flex w-full max-w-[640px] flex-col gap-4">
        <StoryTray groups={stories} />
        {progress && <OnboardingChecklist progress={progress} />}
        <Link
          href="/compose"
          className="hidden items-center gap-3 rounded-lg border border-border bg-card p-3 shadow-sm transition-colors hover:bg-secondary md:flex"
        >
          <Avatar src={avatarUrl} name={name} size={40} />
          <span className="flex-1 rounded-full bg-secondary px-4 py-2.5 text-muted-foreground">{t("composePrompt", { name: name.split(" ")[0] })}</span>
        </Link>
        <FeedList
          initial={feed.posts}
          initialCursor={feed.nextCursor}
          suggestions={<SuggestionRow items={suggestions} />}
          empty={
            <div className="flex flex-col gap-4">
              <EmptyState title={t("emptyTitle")} body={t("emptyBody")} />
              <SuggestionRow items={suggestions} />
            </div>
          }
        />
      </div>
      <aside className="hidden flex-col gap-4 lg:flex" aria-label={t("rail")}>
        <div className="sticky top-6 flex flex-col gap-4">
          <section aria-labelledby="rail-events" className="rounded-lg border border-border bg-card p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 id="rail-events" className="font-semibold">
                {t("upcoming")}
              </h2>
              <Link href="/events" className="text-sm font-medium text-primary hover:underline">
                {t("allEvents")}
              </Link>
            </div>
            {events.length ? (
              <ul className="-mx-2 flex flex-col">
                {events.map((e) => (
                  <li key={e.id}>
                    <EventCard e={e} compact />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-3 text-sm text-muted-foreground">{t("noEvents")}</p>
            )}
          </section>
          <SuggestionList items={suggestions.slice(0, 5)} />
          <p className="px-2 text-xs text-muted-foreground">{t("campusNote", { campus: (await getLocale()) === "ar" ? v.campus.nameAr : v.campus.nameEn })}</p>
        </div>
      </aside>
    </div>
  );
}
