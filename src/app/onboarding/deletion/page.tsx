import { getFormatter, getTranslations } from "next-intl/server";
import { onboardingGuard } from "../guard";
import { CancelDeletionButton } from "@/components/profile/cancel-deletion";

export default async function DeletionPendingPage() {
  const v = await onboardingGuard("/onboarding/deletion");
  const t = await getTranslations("onboarding.deletion");
  const f = await getFormatter();
  const requested = v.profile.deletionRequestedAt!;
  const due = new Date(requested.getTime() + v.campus.settings.deletionGraceDays * 86400000);
  return (
    <div className="rounded-lg border border-border bg-card p-6">
      <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>
      <p className="mt-3 text-muted-foreground">{t("body", { date: f.dateTime(due, "long") })}</p>
      <p className="mt-2 text-sm text-muted-foreground">{t("legalNote")}</p>
      <div className="mt-6">
        <CancelDeletionButton />
      </div>
    </div>
  );
}
