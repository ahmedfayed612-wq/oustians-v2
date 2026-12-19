"use client";

import { useTranslations } from "next-intl";

/** Turns a stable error code from a server action into a sentence. */
export function useErrorText() {
  const t = useTranslations("errors");
  return (code?: string | null, values?: Record<string, string | number>) => {
    if (!code) return null;
    const key = code.split(":")[0];
    return t.has(key) ? t(key, values) : t("unexpected");
  };
}
