"use client";

import { useRef, useState } from "react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

const toLatin = (s: string) => s.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));

/** Six boxes for the emailed code. Accepts paste and Arabic-Indic digits. Always LTR. */
export function CodeInput({ name, invalid }: { name: string; invalid?: boolean }) {
  const t = useTranslations("auth.verify");
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const set = (i: number, v: string) => {
    const clean = toLatin(v).replace(/\D/g, "");
    if (clean.length > 1) {
      const next = clean.slice(0, 6).split("");
      setDigits((d) => d.map((_, k) => next[k] ?? ""));
      refs.current[Math.min(next.length, 5)]?.focus();
      return;
    }
    setDigits((d) => d.map((x, k) => (k === i ? clean : x)));
    if (clean && i < 5) refs.current[i + 1]?.focus();
  };
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{t("codeLabel")}</legend>
      <input type="hidden" name={name} value={digits.join("")} />
      <motion.div
        dir="ltr"
        className="flex justify-between gap-2"
        animate={invalid ? { x: [0, -8, 8, -5, 5, 0] } : { x: 0 }}
        transition={{ duration: 0.4 }}
      >
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            value={d}
            onChange={(e) => set(i, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Backspace" && !d && i > 0) refs.current[i - 1]?.focus();
            }}
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            maxLength={6}
            aria-label={t("digit", { n: i + 1 })}
            aria-invalid={invalid || undefined}
            className={cn(
              "h-14 w-full min-w-0 rounded-md border bg-card text-center text-2xl font-semibold tabular-nums outline-none transition-[border-color,box-shadow]",
              "focus:border-primary focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--ring)_22%,transparent)]",
              invalid ? "border-destructive" : "border-input",
            )}
          />
        ))}
      </motion.div>
    </fieldset>
  );
}
