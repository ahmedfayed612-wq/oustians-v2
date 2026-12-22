import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requireMember } from "@/server/viewer";
import { pendingRequests, searchPeople } from "@/server/people";
import { getSuggestions, searchPosts } from "@/server/feed";
import { searchEvents } from "@/server/events";
import { Avatar, EmptyState, VerifiedTick } from "@/components/ui/misc";
import { ConnectButton } from "@/components/people/connect-button";
import { SearchBox } from "@/components/people/search-box";
import { EventCard } from "@/components/events/event-card";
import { PostCard } from "@/components/feed/post-card";
import { cn } from "@/lib/utils";

const TABS = ["all", "people", "posts", "events"] as const;
type Tab = (typeof TABS)[number];
/** How many of each the "all" tab shows before "see all". */
const FEW = { people: 4, events: 3, posts: 5 };

export async function generateMetadata() {
  const t = await getTranslations("search");
  return { title: t("title") };
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string; t?: string }> }) {
  const v = await requireMember();
  const t = await getTranslations("search");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 60);
  const tab: Tab = TABS.find((x) => x === sp.t) ?? "all";
  const me = v.user.id;
  const wants = (k: Tab) => Boolean(q) && (tab === "all" || tab === k);
  const size = (k: keyof typeof FEW) => (tab === "all" ? FEW[k] + 1 : 30);
  const [people, posts, events, requests, suggestions] = await Promise.all([
    wants("people") ? searchPeople(me, q, size("people")) : [],
    wants("posts") ? searchPosts(me, v.campus.id, q, size("posts")) : [],
    wants("events") ? searchEvents(me, v.campus.id, q, size("events")) : [],
    q ? [] : pendingRequests(me),
    q ? [] : getSuggestions(me, 12),
  ]);
  const href = (k: Tab) => `/search?q=${encodeURIComponent(q)}${k === "all" ? "" : `&t=${k}`}`;
  const few = <T,>(k: keyof typeof FEW, list: T[]) => (tab === "all" ? list.slice(0, FEW[k]) : list);
  const heading = (k: keyof typeof FEW, n: number) =>
    tab === "all" && (
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-semibold">{t(`tabs.${k}`)}</h2>
        {n > FEW[k] && (
          <Link href={href(k)} className="text-sm font-semibold text-primary hover:underline">
            {t("seeAll")}
          </Link>
        )}
      </div>
    );
  return (
    <div className="mx-auto max-w-[640px] px-4 py-4 md:py-8">
      <h1 className="mb-4 text-2xl font-bold tracking-tight">{t("title")}</h1>
      <SearchBox initial={q} />
      {q ? (
        <>
          <nav className="mt-4 flex gap-1 rounded-md bg-secondary p-1" aria-label={t("tabsLabel")}>
            {TABS.map((k) => (
              <Link key={k} href={href(k)} replace scroll={false} aria-current={tab === k ? "page" : undefined} className={cn("flex-1 rounded-sm py-2 text-center text-sm font-medium", tab === k ? "bg-card shadow-sm" : "text-muted-foreground")}>
                {t(`tabs.${k}`)}
              </Link>
            ))}
          </nav>
          <div className="mt-6 flex flex-col gap-8" aria-live="polite">
            {people.length + posts.length + events.length === 0 && <EmptyState title={t("noResults", { q })} body={t("noResultsBody")} />}
            {people.length > 0 && (
              <section aria-label={t("tabs.people")}>
                {heading("people", people.length)}
                <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-card">
                  {few("people", people).map((r) => (
                    <li key={r.id} className="flex items-center gap-3 p-3">
                      <Link href={`/u/${r.handle}`} className="flex min-w-0 flex-1 items-center gap-3">
                        <Avatar src={r.avatarUrl} name={r.name} size={44} />
                        <span className="min-w-0">
                          <span className="flex items-center gap-1 font-semibold">
                            <span className="truncate">{r.name}</span>
                            {r.verified && <VerifiedTick />}
                          </span>
                          <span className="block truncate text-sm text-muted-foreground">
                            <bdi className="bidi-isolate">@{r.handle}</bdi>
                            {r.mutuals > 0 ? ` · ${t("mutuals", { count: r.mutuals })}` : r.faculty ? ` · ${r.faculty}` : ""}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {events.length > 0 && (
              <section aria-label={t("tabs.events")}>
                {heading("events", events.length)}
                <ul className="flex flex-col gap-4">
                  {few("events", events).map((e) => (
                    <li key={e.id}>
                      <EventCard e={e} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {posts.length > 0 && (
              <section aria-label={t("tabs.posts")}>
                {heading("posts", posts.length)}
                <ul className="flex flex-col gap-4">
                  {few("posts", posts).map((p) => (
                    <li key={p.id}>
                      <PostCard post={p} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </>
      ) : (
        <>
          {requests.length > 0 && (
            <section className="mt-6" aria-labelledby="req-h">
              <h2 id="req-h" className="mb-3 font-semibold">
                {t("requests", { count: requests.length })}
              </h2>
              <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-card">
                {requests.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-3 p-3">
                    <Link href={`/u/${r.handle}`} className="flex min-w-0 flex-1 items-center gap-3">
                      <Avatar src={r.avatarUrl} name={r.name} size={44} />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{r.name}</span>
                        <bdi className="bidi-isolate block truncate text-sm text-muted-foreground">@{r.handle}</bdi>
                      </span>
                    </Link>
                    <ConnectButton userId={r.id} initial="incoming" size="sm" />
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="mt-6" aria-labelledby="sug-h">
            <h2 id="sug-h" className="mb-3 font-semibold">
              {t("suggested")}
            </h2>
            {suggestions.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("noSuggestions")}</p>
            ) : (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {suggestions.map((s) => (
                  <li key={s.id} className="flex flex-col items-center gap-2 rounded-lg border border-border bg-card p-4 text-center">
                    <Link href={`/u/${s.handle}`} className="flex flex-col items-center gap-2">
                      <Avatar src={s.avatarUrl} name={s.name} size={64} />
                      <span className="line-clamp-1 text-sm font-semibold">{s.name}</span>
                    </Link>
                    <span className="line-clamp-1 text-xs text-muted-foreground">{s.mutuals > 0 ? t("mutuals", { count: s.mutuals }) : (s.faculty ?? "")}</span>
                    <ConnectButton userId={s.id} initial="none" size="sm" full />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
