"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Avatar, VerifiedTick } from "@/components/ui/misc";
import type { AuthorDTO } from "@/server/feed";
import { ConnectButton } from "./connect-button";

type S = AuthorDTO & { mutuals: number; faculty: string | null };

function Meta({ s }: { s: S }) {
  const t = useTranslations("people");
  return (
    <span className="block truncate text-xs text-muted-foreground">
      {s.mutuals > 0 ? t("mutuals", { count: s.mutuals }) : (s.faculty ?? t("atOust"))}
    </span>
  );
}

/** Horizontal cards, inserted in the phone feed after the second post. */
export function SuggestionRow({ items }: { items: S[] }) {
  const t = useTranslations("people");
  if (!items.length) return null;
  return (
    <section className="rounded-lg border border-border bg-card py-4" aria-labelledby="sugg-row-h">
      <h2 id="sugg-row-h" className="mb-3 px-4 font-semibold">
        {t("suggestedTitle")}
      </h2>
      <ul className="scrollbar-none flex gap-3 overflow-x-auto px-4">
        {items.map((s) => (
          <li key={s.id} className="flex w-40 shrink-0 flex-col items-center gap-2 rounded-md border border-border p-3 text-center">
            <Link href={`/u/${s.handle}`} className="flex flex-col items-center gap-2">
              <Avatar src={s.avatarUrl} name={s.name} size={64} />
              <span className="flex max-w-full items-center gap-1">
                <span className="truncate text-sm font-semibold">{s.name}</span>
                {s.verified && <VerifiedTick />}
              </span>
            </Link>
            <Meta s={s} />
            <ConnectButton userId={s.id} initial="none" size="sm" full />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Compact list for the desktop right rail. */
export function SuggestionList({ items }: { items: S[] }) {
  const t = useTranslations("people");
  if (!items.length) return null;
  return (
    <section aria-labelledby="sugg-list-h" className="rounded-lg border border-border bg-card p-4">
      <h2 id="sugg-list-h" className="mb-3 font-semibold">
        {t("suggestedTitle")}
      </h2>
      <ul className="flex flex-col gap-3">
        {items.map((s) => (
          <li key={s.id} className="flex items-center gap-3">
            <Link href={`/u/${s.handle}`}>
              <Avatar src={s.avatarUrl} name={s.name} size={40} />
            </Link>
            <div className="min-w-0 flex-1">
              <Link href={`/u/${s.handle}`} className="block truncate text-sm font-semibold hover:underline">
                {s.name}
              </Link>
              <Meta s={s} />
            </div>
            <ConnectButton userId={s.id} initial="none" size="sm" />
          </li>
        ))}
      </ul>
    </section>
  );
}
