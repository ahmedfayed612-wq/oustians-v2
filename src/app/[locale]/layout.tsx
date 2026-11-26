import React from "react";
import LocaleSync from "@/components/shared/LocaleSync";

export const instant = false;

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const locale = (await params).locale;

  return (
    <React.Suspense fallback={null}>
      <LocaleSync locale={locale} />
      {children}
    </React.Suspense>
  );
}




