import { getTranslations } from "next-intl/server";
import { RoofMark } from "@/components/brand";
import { RetryButton } from "./retry";

export const dynamic = "force-static";

export default async function OfflinePage() {
  const t = await getTranslations("offline");
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-primary px-6 text-center text-primary-foreground">
      <RoofMark className="h-12 w-14" />
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <p className="max-w-xs opacity-85">{t("body")}</p>
      <RetryButton label={t("retry")} />
    </main>
  );
}
