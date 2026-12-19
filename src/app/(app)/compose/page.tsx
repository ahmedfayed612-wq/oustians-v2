import { getTranslations } from "next-intl/server";
import { requireMember } from "@/server/viewer";
import { Composer } from "@/components/feed/composer";
import { BackLink } from "@/components/shell/back-link";

export async function generateMetadata() {
  const t = await getTranslations("composer");
  return { title: t("title") };
}

export default async function ComposePage() {
  await requireMember();
  const t = await getTranslations("composer");
  return (
    <div className="mx-auto max-w-[640px] px-4 py-4 md:py-8">
      <div className="mb-4 flex items-center gap-2">
        <BackLink />
        <h1 className="text-xl font-bold">{t("title")}</h1>
      </div>
      <div className="rounded-lg border border-border bg-card p-4 shadow-sm md:p-5">
        <Composer />
      </div>
      <p className="mt-3 px-1 text-sm text-muted-foreground">{t("audienceNote")}</p>
    </div>
  );
}
