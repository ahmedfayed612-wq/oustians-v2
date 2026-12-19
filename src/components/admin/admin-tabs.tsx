"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

export function AdminTabs({ counts }: { counts: { pending: number; reports: number; appeals: number } }) {
  const t = useTranslations("admin.tabs");
  const pathname = usePathname();
  const tabs = [
    { href: "/admin", label: t("approvals"), n: counts.pending },
    { href: "/admin/reports", label: t("reports"), n: counts.reports + counts.appeals },
    { href: "/admin/members", label: t("members"), n: 0 },
    { href: "/admin/audit", label: t("audit"), n: 0 },
  ];
  return (
    <nav className="scrollbar-none mt-4 flex gap-1 overflow-x-auto border-b border-border" aria-label={t("label")}>
      {tabs.map((tab) => {
        const active = tab.href === "/admin" ? pathname === "/admin" : pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn("relative flex shrink-0 items-center gap-2 px-3 py-3 text-sm font-medium", active ? "text-primary" : "text-muted-foreground hover:text-foreground")}
          >
            {tab.label}
            {tab.n > 0 && <span className="rounded-full bg-gold-surface px-2 text-xs font-semibold text-gold-foreground tabular-nums">{tab.n}</span>}
            {active && <motion.span layoutId="admin-tab" className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary" />}
          </Link>
        );
      })}
    </nav>
  );
}
