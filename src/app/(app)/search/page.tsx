import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requireMember } from "@/server/viewer";
import { pendingRequests, searchPeople } from "@/server/people";
import { getSuggestions } from "@/server/feed";
import { Avatar, EmptyState, VerifiedTick } from "@/components/ui/misc";
import { ConnectButton } from "@/components/people/connect-button";
import { SearchBox } from "@/components/people/search-box";

export async function generateMetadata() {
  const t = await getTranslations("search");
  return { title: t("title") };
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const v = await requireMember();
  const t = await getTranslations("search");
  const q = ((await searchParams).q ?? "").slice(0, 60);
  const [results, requests, suggestions] = await Promise.all([
    q ? searchPeople(v.user.id, q) : Promise.resolve([]),
    q ? Promise.resolve([]) : pendingRequests(v.user.id),
    q ? Promise.resolve([]) : getSuggestions(v.user.id, 12),
  ]);
  return (
    <div className="mx-auto max-w-[640px] px-4 py-4 md:py-8">
      <h1 className="mb-4 text-2xl font-bold tracking-tight">{t("title")}</h1>
      <SearchBox initial={q} />
      {q ? (
        <section className="mt-6" aria-live="polite">
          {results.length === 0 ? (
            <EmptyState title={t("noResults", { q })} body={t("noResultsBody")} />
          ) : (
            <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-card">
              {results.map((r) => (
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
          )}
        </section>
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
