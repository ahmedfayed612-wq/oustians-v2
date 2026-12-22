"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Search, X } from "lucide-react";

export function SearchBox({ initial }: { initial: string }) {
  const t = useTranslations("search");
  const router = useRouter();
  const pathname = usePathname();
  const tab = useSearchParams().get("t");
  const tabRef = useRef(tab);
  useEffect(() => {
    tabRef.current = tab;
  }, [tab]);
  const [q, setQ] = useState(initial);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const h = setTimeout(() => router.replace(q.trim() ? `${pathname}?q=${encodeURIComponent(q.trim())}${tabRef.current ? `&t=${tabRef.current}` : ""}` : pathname), 300);
    return () => clearTimeout(h);
  }, [q, pathname, router]);
  return (
    <div className="relative" role="search">
      <Search className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <label htmlFor="people-search" className="sr-only">
        {t("label")}
      </label>
      <input
        id="people-search"
        type="search"
        autoFocus
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t("placeholder")}
        dir="auto"
        className="h-12 w-full rounded-full border border-input bg-card ps-12 pe-12 text-[15px] outline-none focus:border-primary [&::-webkit-search-cancel-button]:hidden"
      />
      {q && (
        <button type="button" onClick={() => setQ("")} aria-label={t("clear")} className="absolute end-3 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full hover:bg-secondary">
          <X className="size-4" aria-hidden />
        </button>
      )}
    </div>
  );
}
