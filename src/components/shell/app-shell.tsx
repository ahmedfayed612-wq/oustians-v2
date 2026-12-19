"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext } from "react";
import { useTranslations } from "next-intl";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import {
  Bell,
  Calendar,
  House,
  MessageCircle,
  Plus,
  Presentation,
  Search,
  Settings,
  ShieldCheck,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Wordmark } from "@/components/brand";
import { Avatar, OfflineBanner } from "@/components/ui/misc";
import { LocaleSwitch, ThemeSwitch } from "./preference-toggles";
import { useLiveCounts, type Counts } from "./use-live";

export type Me = { id: string; name: string; handle: string; avatarUrl: string | null; isAdmin: boolean };

const MeContext = createContext<Me | null>(null);
export function useMe() {
  const me = useContext(MeContext);
  if (!me) throw new Error("useMe outside AppShell");
  return me;
}

type NavItem = { href: string; key: "home" | "events" | "messages" | "groups" | "profile"; icon: typeof House; badge?: number };

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

function CountBadge({ n, className }: { n: number; className?: string }) {
  return (
    <AnimatePresence>
      {n > 0 && (
        <motion.span
          key="b"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          exit={{ scale: 0 }}
          className={cn(
            "absolute grid min-w-[18px] place-items-center rounded-full bg-destructive px-1 text-[11px] font-bold leading-[18px] text-white tabular-nums dark:text-background",
            className,
          )}
        >
          {n > 99 ? "99+" : n}
        </motion.span>
      )}
    </AnimatePresence>
  );
}

export function AppShell({ me, counts: initial, children }: { me: Me; counts: Counts; children: React.ReactNode }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const counts = useLiveCounts(initial);
  const profileHref = me.handle ? `/u/${me.handle}` : "/settings";

  const items: NavItem[] = [
    { href: "/", key: "home", icon: House },
    { href: "/events", key: "events", icon: Calendar },
    { href: "/messages", key: "messages", icon: MessageCircle, badge: counts.messages },
    { href: "/groups", key: "groups", icon: Presentation, badge: counts.groupInvites },
    { href: profileHref, key: "profile", icon: User },
  ];
  // D-08: floating create button on Home and Profile only.
  const showFab = pathname === "/" || pathname === profileHref;
  const immersive = /^\/messages\/[^/]+$/.test(pathname) || pathname.startsWith("/stories/");

  return (
    <MeContext.Provider value={me}>
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
      >
        {t("skip")}
      </a>
      <div className="min-h-dvh md:grid md:grid-cols-[76px_minmax(0,1fr)] xl:grid-cols-[248px_minmax(0,1fr)]">
        {/* Desktop sidebar */}
        <aside className="sticky top-0 hidden h-dvh flex-col border-e border-border px-3 py-5 md:flex">
          <Link href="/" className="mb-6 flex items-center px-2" aria-label={t("home")}>
            <span className="xl:hidden">
              <Wordmark className="[&>span:last-child]:hidden" />
            </span>
            <span className="hidden xl:inline-flex">
              <Wordmark />
            </span>
          </Link>
          <LayoutGroup id="sidebar">
            <nav aria-label={t("primary")} className="flex flex-col gap-1">
              {items.map((it) => {
                const active = isActive(pathname, it.href);
                return (
                  <Link
                    key={it.key}
                    href={it.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group relative flex h-12 items-center gap-3 rounded-md px-3 font-medium transition-colors",
                      active ? "text-primary" : "text-foreground hover:bg-secondary",
                    )}
                  >
                    {active && (
                      <motion.span layoutId="sidebar-pill" className="absolute inset-0 -z-10 rounded-md bg-secondary" />
                    )}
                    <span className="relative">
                      <it.icon className="size-[22px]" aria-hidden strokeWidth={active ? 2.4 : 2} />
                      <CountBadge n={it.badge ?? 0} className="-end-2.5 -top-2" />
                    </span>
                    <span className="hidden xl:inline">{t(it.key)}</span>
                  </Link>
                );
              })}
              <Link
                href="/notifications"
                aria-current={pathname === "/notifications" ? "page" : undefined}
                className={cn(
                  "relative flex h-12 items-center gap-3 rounded-md px-3 font-medium transition-colors",
                  pathname === "/notifications" ? "bg-secondary text-primary" : "hover:bg-secondary",
                )}
              >
                <span className="relative">
                  <Bell className="size-[22px]" aria-hidden />
                  <CountBadge n={counts.notifications} className="-end-2.5 -top-2" />
                </span>
                <span className="hidden xl:inline">{t("notifications")}</span>
              </Link>
              <Link href="/search" className="flex h-12 items-center gap-3 rounded-md px-3 font-medium hover:bg-secondary">
                <Search className="size-[22px]" aria-hidden />
                <span className="hidden xl:inline">{t("search")}</span>
              </Link>
              {me.isAdmin && (
                <Link
                  href="/admin"
                  className={cn(
                    "flex h-12 items-center gap-3 rounded-md px-3 font-medium hover:bg-secondary",
                    pathname.startsWith("/admin") && "bg-secondary text-primary",
                  )}
                >
                  <ShieldCheck className="size-[22px]" aria-hidden />
                  <span className="hidden xl:inline">{t("admin")}</span>
                </Link>
              )}
            </nav>
          </LayoutGroup>
          <Link
            href="/compose"
            className="mt-6 flex h-12 items-center justify-center gap-2 rounded-md bg-primary font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary-hover"
          >
            <Plus className="size-5" aria-hidden />
            <span className="hidden xl:inline">{t("create")}</span>
          </Link>
          <div className="mt-auto flex flex-col gap-2">
            <div className="flex items-center justify-center gap-1 xl:justify-start">
              <LocaleSwitch />
              <ThemeSwitch />
              <Link href="/settings" aria-label={t("settings")} className="grid size-10 place-items-center rounded-full hover:bg-secondary">
                <Settings className="size-5" aria-hidden />
              </Link>
            </div>
            <Link href={profileHref} className="flex items-center gap-3 rounded-md p-2 hover:bg-secondary">
              <Avatar src={me.avatarUrl} name={me.name} size={36} />
              <span className="hidden min-w-0 xl:block">
                <span className="block truncate text-sm font-semibold">{me.name}</span>
                <span className="bidi-isolate block truncate text-start text-xs text-muted-foreground">@{me.handle}</span>
              </span>
            </Link>
          </div>
        </aside>

        <div className="flex min-w-0 flex-col">
          {/* Mobile header: identity, search, language, theme, notifications */}
          {!immersive && (
            <header className="sticky top-0 z-30 border-b border-border bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur-md md:hidden">
              <div className="flex h-14 items-center gap-1 px-3">
                <Link href="/" aria-label={t("home")} className="me-auto">
                  <Wordmark />
                </Link>
                <Link href="/search" aria-label={t("search")} className="grid size-10 place-items-center rounded-full hover:bg-secondary">
                  <Search className="size-5" aria-hidden />
                </Link>
                <LocaleSwitch />
                <ThemeSwitch />
                <Link
                  href="/notifications"
                  aria-label={t("notificationsCount", { count: counts.notifications })}
                  className="relative grid size-10 place-items-center rounded-full hover:bg-secondary"
                >
                  <Bell className="size-5" aria-hidden />
                  <CountBadge n={counts.notifications} className="end-1 top-1" />
                </Link>
              </div>
            </header>
          )}
          <OfflineBanner />
          <main id="main" className={cn("flex-1", !immersive && "pb-[calc(env(safe-area-inset-bottom)+76px)] md:pb-0")}>
            {children}
          </main>
        </div>
      </div>

      {/* D-08 floating create */}
      <AnimatePresence>
        {showFab && (
          <motion.div
            key="fab"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            className="fixed bottom-[calc(env(safe-area-inset-bottom)+84px)] end-4 z-40 md:hidden"
          >
            <Link
              href="/compose"
              aria-label={t("create")}
              className="grid size-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform active:scale-95"
            >
              <Plus className="size-6" aria-hidden />
            </Link>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile bottom navigation */}
      {!immersive && (
        <nav
          aria-label={t("primary")}
          className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
        >
          <LayoutGroup id="bottom">
            <ul className="grid h-16 grid-cols-5">
              {items.map((it) => {
                const active = isActive(pathname, it.href);
                return (
                  <li key={it.key}>
                    <Link
                      href={it.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "relative flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
                        active ? "text-primary" : "text-muted-foreground",
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="bottom-pill"
                          className="absolute top-1.5 h-8 w-14 rounded-full bg-secondary"
                          transition={{ type: "spring", stiffness: 500, damping: 34 }}
                        />
                      )}
                      <motion.span
                        className="relative"
                        animate={active ? { y: [0, -3, 0] } : { y: 0 }}
                        transition={{ duration: 0.35 }}
                      >
                        {it.key === "profile" ? (
                          <span className={cn("block rounded-full", active && "ring-2 ring-primary ring-offset-1 ring-offset-background")}>
                            <Avatar src={me.avatarUrl} name={me.name} size={24} />
                          </span>
                        ) : (
                          <it.icon className="size-6" aria-hidden strokeWidth={active ? 2.4 : 2} />
                        )}
                        <CountBadge n={it.badge ?? 0} className="-end-2.5 -top-1.5" />
                      </motion.span>
                      <span className="relative">{t(it.key)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </LayoutGroup>
        </nav>
      )}
    </MeContext.Provider>
  );
}
