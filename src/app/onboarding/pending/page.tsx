import { getTranslations } from "next-intl/server";
import { onboardingGuard } from "../guard";
import { SignUpSteps } from "@/components/auth/sign-up-steps";
import { PendingIllustration } from "@/components/profile/pending-illustration";
import { RefreshStatus } from "@/components/profile/refresh-status";

export async function generateMetadata() {
  const t = await getTranslations("onboarding.pending");
  return { title: t("title") };
}

export default async function PendingPage() {
  const v = await onboardingGuard("/onboarding/pending");
  const t = await getTranslations("onboarding.pending");
  return (
    <div className="flex flex-col items-center text-center">
      <div className="w-full text-start">
        <SignUpSteps current={3} />
      </div>
      <PendingIllustration />
      <h1 className="mt-6 text-2xl font-bold tracking-tight">{t("title")}</h1>
      <p className="mt-3 max-w-md text-muted-foreground">{t("body", { name: v.profile.displayName ?? "" })}</p>
      {/* D-13 */}
      <p className="mt-6 rounded-full bg-secondary px-4 py-2 text-sm font-medium">{t("eta")}</p>
      <ul className="mt-10 w-full max-w-md space-y-3 text-start text-sm text-muted-foreground">
        <li className="rounded-md border border-border bg-card p-4">{t("tipNotify")}</li>
        <li className="rounded-md border border-border bg-card p-4">{t("tipEdit")}</li>
      </ul>
      <RefreshStatus />
    </div>
  );
}
