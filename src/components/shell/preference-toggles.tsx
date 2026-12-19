"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { AnimatePresence, motion } from "motion/react";
import { Moon, Sun } from "lucide-react";
import { setLocaleAction } from "@/actions/preferences";
import { useMounted } from "@/lib/use-mounted";
import { cn } from "@/lib/utils";

/** Compact language switch: shows "e" while in Arabic and "ع" while in English. */
export function LocaleSwitch({ tone = "light", className }: { tone?: "light" | "dark"; className?: string }) {
  const locale = useLocale();
  const t = useTranslations("prefs");
  const router = useRouter();
  const [pending, start] = useTransition();
  const next = locale === "ar" ? "en" : "ar";
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await setLocaleAction(next);
          router.refresh();
        })
      }
      aria-label={t("switchLanguage")}
      lang={next}
      className={cn(
        "grid size-10 place-items-center rounded-full text-[17px] font-bold transition-colors",
        tone === "dark" ? "text-[#f7f6f1] hover:bg-white/10" : "text-foreground hover:bg-secondary",
        pending && "opacity-60",
        className,
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={next}
          initial={{ opacity: 0, rotateY: 90 }}
          animate={{ opacity: 1, rotateY: 0 }}
          exit={{ opacity: 0, rotateY: -90 }}
          transition={{ duration: 0.18 }}
          className={next === "en" ? "font-[family-name:var(--font-latin)]" : "font-[family-name:var(--font-arabic)]"}
        >
          {next === "en" ? "e" : "ع"}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

export function ThemeSwitch({ tone = "light", className }: { tone?: "light" | "dark"; className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const t = useTranslations("prefs");
  const mounted = useMounted();
  const dark = mounted && resolvedTheme === "dark";
  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={!mounted ? t("theme") : dark ? t("lightMode") : t("darkMode")}
      className={cn(
        "grid size-10 place-items-center rounded-full transition-colors",
        tone === "dark" ? "text-[#f7f6f1] hover:bg-white/10" : "text-foreground hover:bg-secondary",
        className,
      )}
    >
      <span suppressHydrationWarning className="relative block size-5">
        <Sun aria-hidden className="absolute inset-0 size-5 transition-all duration-300 dark:rotate-90 dark:scale-0" />
        <Moon aria-hidden className="absolute inset-0 size-5 -rotate-90 scale-0 transition-all duration-300 dark:rotate-0 dark:scale-100" />
      </span>
    </button>
  );
}

export function PreferenceToggles({ tone = "light" }: { tone?: "light" | "dark" }) {
  return (
    <div className="flex items-center gap-1">
      <LocaleSwitch tone={tone} />
      <ThemeSwitch tone={tone} />
    </div>
  );
}
