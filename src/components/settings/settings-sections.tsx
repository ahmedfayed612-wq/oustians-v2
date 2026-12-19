"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { LogOut } from "lucide-react";
import { updatePrivacyAction } from "@/actions/profile";
import { unblockAction } from "@/actions/social";
import { requestDeletionAction } from "@/actions/onboarding";
import { signOutAction } from "@/app/auth/actions";
import type { AuthorDTO } from "@/server/feed";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/misc";
import { toast } from "@/components/ui/toast";
import { useErrorText } from "@/components/auth/use-error-text";
import { LocaleSwitch, ThemeSwitch } from "@/components/shell/preference-toggles";

type Privacy = { isPrivate: boolean; hideBio: boolean; hideFaculty: boolean; hideYear: boolean };

export function PrivacySection({ initial }: { initial: Privacy }) {
  const t = useTranslations("settings.privacy");
  const errorText = useErrorText();
  const [p, setP] = useState(initial);
  const [, start] = useTransition();
  const set = (k: keyof Privacy, v: boolean) => {
    const prev = p;
    const next = { ...p, [k]: v };
    setP(next);
    start(async () => {
      const r = await updatePrivacyAction(next);
      if (!r.ok) {
        setP(prev);
        toast.error(errorText(r.error) ?? "");
      } else toast.success(t("saved"));
    });
  };
  return (
    <div className="flex flex-col gap-5">
      <Switch label={t("private")} description={t("privateHint")} checked={p.isPrivate} onChange={(v) => set("isPrivate", v)} />
      <Switch label={t("hideBio")} checked={p.hideBio} onChange={(v) => set("hideBio", v)} />
      <Switch label={t("hideFaculty")} checked={p.hideFaculty} onChange={(v) => set("hideFaculty", v)} />
      <Switch label={t("hideYear")} checked={p.hideYear} onChange={(v) => set("hideYear", v)} />
    </div>
  );
}

export function AppearanceSection() {
  const t = useTranslations("settings.appearance");
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <span>{t("language")}</span>
        <LocaleSwitch />
      </div>
      <div className="flex items-center justify-between gap-3">
        <span>{t("theme")}</span>
        <ThemeSwitch />
      </div>
    </div>
  );
}

export function BlockedSection({ users }: { users: AuthorDTO[] }) {
  const t = useTranslations("settings.blocked");
  const router = useRouter();
  const [pending, start] = useTransition();
  if (!users.length) return <p className="text-sm text-muted-foreground">{t("none")}</p>;
  return (
    <ul className="flex flex-col divide-y divide-border">
      {users.map((u) => (
        <li key={u.id} className="flex items-center gap-3 py-2.5">
          <Avatar src={u.avatarUrl} name={u.name} size={36} />
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{u.name}</span>
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() =>
              start(async () => {
                await unblockAction(u.id);
                toast.success(t("unblocked", { name: u.name }));
                router.refresh();
              })
            }
          >
            {t("unblock")}
          </Button>
        </li>
      ))}
    </ul>
  );
}

export function AccountSection({ graceDays, email }: { graceDays: number; email: string }) {
  const t = useTranslations("settings.account");
  const errorText = useErrorText();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-sm text-muted-foreground">{t("email")}</p>
        <p className="font-medium">
          <bdi className="bidi-isolate">{email}</bdi>
        </p>
      </div>
      <Link href="/auth/forgot-password" className="text-sm font-semibold text-primary hover:underline">
        {t("changePassword")}
      </Link>
      <form action={signOutAction}>
        <Button type="submit" variant="outline">
          <LogOut className="size-4 flip-rtl" aria-hidden />
          {t("signOut")}
        </Button>
      </form>
      <div className="rounded-md border border-destructive/30 p-4">
        <p className="font-semibold text-destructive">{t("deleteTitle")}</p>
        <p className="mt-1 text-sm text-muted-foreground">{t("deleteBody", { days: graceDays })}</p>
        {confirming ? (
          <form
            className="mt-3 flex flex-col gap-3"
            action={(fd) =>
              start(async () => {
                const r = await requestDeletionAction(fd);
                if (!r.ok) return toast.error(errorText(r.error) ?? "");
                router.replace("/onboarding/deletion");
              })
            }
          >
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="confirm" required className="mt-1 size-4 accent-[var(--destructive)]" />
              {t("deleteConfirm", { days: graceDays })}
            </label>
            <div className="flex gap-2">
              <Button type="submit" variant="destructive" loading={pending}>
                {t("deleteSubmit")}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setConfirming(false)}>
                {t("cancel")}
              </Button>
            </div>
          </form>
        ) : (
          <Button className="mt-3" variant="outline" onClick={() => setConfirming(true)}>
            {t("deleteStart")}
          </Button>
        )}
      </div>
    </div>
  );
}
