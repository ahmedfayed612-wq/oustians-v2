"use client";

import { useEffect } from "react";

type LocaleSyncProps = { locale: string };

/**
 * Sets <html> lang/dir from the active locale. Receives locale as a prop so no
 * routing hook is needed during prerendering (avoids blocking prerender).
 */
export default function LocaleSync({ locale }: LocaleSyncProps) {
  useEffect(() => {
    const html = document.documentElement;
    const isRTL = locale === "ar";
    html.lang = isRTL ? "ar-EG" : "en";
    html.dir = isRTL ? "rtl" : "ltr";
  }, [locale]);

  return null;
}
