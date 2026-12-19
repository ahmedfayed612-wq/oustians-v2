"use client";

import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/** Sign-up is a real sequence (account, email code, profile, approval), so it is numbered. */
export function SignUpSteps({ current }: { current: 0 | 1 | 2 | 3 }) {
  const t = useTranslations("auth.steps");
  const steps = [t("account"), t("verify"), t("profile"), t("approval")];
  return (
    <ol className="mb-6 flex items-center gap-2" aria-label={t("label")}>
      {steps.map((s, i) => (
        <li key={s} className="flex flex-1 flex-col gap-1.5" aria-current={i === current ? "step" : undefined}>
          <span className="relative h-1 overflow-hidden rounded-full bg-border">
            <motion.span
              className="absolute inset-0 origin-[var(--o)] rounded-full bg-primary [--o:left] rtl:[--o:right]"
              initial={{ scaleX: i < current ? 1 : 0 }}
              animate={{ scaleX: i <= current ? 1 : 0 }}
              transition={{ duration: 0.5, delay: 0.15 * i, ease: [0.22, 1, 0.36, 1] }}
            />
          </span>
          <span className={cn("text-xs", i === current ? "font-semibold text-foreground" : "text-muted-foreground")}>{s}</span>
        </li>
      ))}
    </ol>
  );
}
