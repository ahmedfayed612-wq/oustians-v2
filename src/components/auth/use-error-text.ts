"use client";

import { useTranslations } from "next-intl";

/** Turns a stable error code from a server action into a sentence. */
export function useErrorText() {
  const t = useTranslations("errors");
  return (code?: string | null, values?: Record<string, string | number>) => {
    if (!code) return null;
    const [key, arg] = code.split(":");
    const n = Number(arg);
    const vals = { ...(Number.isFinite(n) ? { days: n, minutes: n, count: n } : {}), ...values };
    return t.has(key) ? t(key, vals) : t("unexpected");
  };
}
