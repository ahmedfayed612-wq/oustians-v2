import { getTranslations } from "next-intl/server";
import { requireMember } from "@/server/viewer";
import { signedUrl } from "@/server/storage";
import { blockedUsers } from "@/server/settings";
import { ProfileForm } from "@/components/profile/profile-form";
import { AccountSection, AppearanceSection, BlockedSection, PrivacySection } from "@/components/settings/settings-sections";

export async function generateMetadata() {
  const t = await getTranslations("settings");
  return { title: t("title") };
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-20 rounded-lg border border-border bg-card p-5">
      <h2 id={`${id}-h`} className="mb-4 text-lg font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

export default async function SettingsPage() {
  const v = await requireMember();
  const t = await getTranslations("settings");
  const p = v.profile;
  const [avatarUrl, blocked] = await Promise.all([signedUrl(p.avatarKey), blockedUsers(v.user.id)]);
  return (
    <div className="mx-auto max-w-2xl px-4 py-4 md:py-8">
      <h1 className="mb-6 text-2xl font-bold tracking-tight">{t("title")}</h1>
      <div className="flex flex-col gap-5">
        <Section id="profile" title={t("profile")}>
          <ProfileForm
            mode="edit"
            redirectTo={`/u/${p.handle}`}
            initial={{
              displayName: p.displayName ?? "",
              handle: p.handle ?? "",
              accountType: p.accountType,
              faculty: p.faculty ?? "",
              graduationYear: p.graduationYear,
              bio: p.bio ?? "",
              avatarUrl,
            }}
          />
        </Section>
        <Section id="privacy" title={t("privacy.title")}>
          <PrivacySection initial={{ isPrivate: p.isPrivate, hideBio: p.hideBio, hideFaculty: p.hideFaculty, hideYear: p.hideYear }} />
        </Section>
        <Section id="appearance" title={t("appearance.title")}>
          <AppearanceSection />
        </Section>
        <Section id="blocked" title={t("blocked.title")}>
          <BlockedSection users={blocked} />
        </Section>
        <Section id="account" title={t("account.title")}>
          <AccountSection graceDays={v.campus.settings.deletionGraceDays} email={v.user.email} />
        </Section>
      </div>
    </div>
  );
}
