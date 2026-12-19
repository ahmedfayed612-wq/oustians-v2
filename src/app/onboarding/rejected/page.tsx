import { getTranslations } from "next-intl/server";
import { onboardingGuard } from "../guard";
import { ProfileForm } from "@/components/profile/profile-form";
import { signedUrl } from "@/server/storage";

export async function generateMetadata() {
  const t = await getTranslations("onboarding.rejected");
  return { title: t("title") };
}

export default async function RejectedPage() {
  const v = await onboardingGuard("/onboarding/rejected");
  const t = await getTranslations("onboarding.rejected");
  const p = v.profile;
  const max = v.campus.settings.maxResubmissions;
  const left = Math.max(0, max - p.resubmissionCount);
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>
      <div className="mt-4 rounded-md border border-destructive/30 bg-destructive-surface p-4">
        <p className="text-sm font-semibold text-destructive">{t("reasonLabel")}</p>
        <p className="mt-1 text-foreground">{p.rejectionReason ?? t("noReason")}</p>
      </div>
      {left > 0 ? (
        <>
          <p className="mb-8 mt-6 text-muted-foreground">{t("canResubmit", { count: left })}</p>
          <ProfileForm
            mode="resubmit"
            redirectTo="/onboarding/pending"
            initial={{
              displayName: p.displayName ?? "",
              handle: p.handle ?? "",
              accountType: p.accountType,
              faculty: p.faculty ?? "",
              graduationYear: p.graduationYear,
              bio: p.bio ?? "",
              avatarUrl: await signedUrl(p.avatarKey),
            }}
          />
        </>
      ) : (
        <div className="mt-6 rounded-md border border-border bg-card p-5">
          <p className="font-semibold">{t("exhaustedTitle")}</p>
          <p className="mt-2 text-sm text-muted-foreground">{t("exhaustedBody")}</p>
        </div>
      )}
    </>
  );
}
