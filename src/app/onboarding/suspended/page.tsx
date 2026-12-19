import { getFormatter, getTranslations } from "next-intl/server";
import { onboardingGuard } from "../guard";

export default async function SuspendedPage() {
  const v = await onboardingGuard("/onboarding/suspended");
  const t = await getTranslations("onboarding.suspended");
  const f = await getFormatter();
  const until = v.profile.suspendedUntil;
  return (
    <div className="rounded-lg border border-border bg-card p-6">
      <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>
      <p className="mt-3 text-muted-foreground">
        {until ? t("untilBody", { date: f.dateTime(until, "long") }) : t("indefiniteBody")}
      </p>
      <p className="mt-4 text-sm text-muted-foreground">{t("appeal")}</p>
    </div>
  );
}
