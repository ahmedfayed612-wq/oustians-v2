import { getTranslations } from "next-intl/server";
import { Wordmark } from "@/components/brand";
import { PreferenceToggles } from "@/components/shell/preference-toggles";
import { signOutAction } from "@/app/auth/actions";

export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("common");
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-2xl items-center justify-between px-5 pb-2 pt-[max(env(safe-area-inset-top),1rem)]">
        <Wordmark />
        <div className="flex items-center gap-1">
          <PreferenceToggles />
          <form action={signOutAction}>
            <button type="submit" className="rounded-sm px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground">
              {t("signOut")}
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-xl px-5 pb-16 pt-6">{children}</main>
    </div>
  );
}
