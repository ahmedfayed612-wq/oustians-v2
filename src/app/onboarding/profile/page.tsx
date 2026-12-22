import { cookies } from "next/headers";
import { NEXT_COOKIE, safeNext } from "@/lib/next-path";
import { getTranslations } from "next-intl/server";
import { onboardingGuard } from "../guard";
import { ProfileForm } from "@/components/profile/profile-form";
import { SignUpSteps } from "@/components/auth/sign-up-steps";
import { signedUrl } from "@/server/storage";

export async function generateMetadata() {
  const t = await getTranslations("onboarding.profile");
  return { title: t("title") };
}

export default async function ProfileSetupPage() {
  const v = await onboardingGuard("/onboarding/profile");
  const t = await getTranslations("onboarding.profile");
  const p = v.profile;
  return (
    <>
      <SignUpSteps current={2} />
      <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>
      <p className="mb-8 mt-2 text-muted-foreground">{t("body")}</p>
      <ProfileForm
        mode="setup"
        redirectTo={safeNext((await cookies()).get(NEXT_COOKIE)?.value) ?? "/"}
        initial={{
          displayName: p.displayName ?? v.user.name,
          handle: p.handle ?? "",
          accountType: p.accountType,
          faculty: p.faculty ?? "",
          graduationYear: p.graduationYear,
          bio: p.bio ?? "",
          avatarUrl: await signedUrl(p.avatarKey),
        }}
      />
    </>
  );
}
