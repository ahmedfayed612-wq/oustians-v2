"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { liftSuspensionAction, setRoleAction } from "@/actions/admin";
import { useErrorText } from "@/components/auth/use-error-text";
import { Avatar } from "@/components/ui/misc";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";

type M = {
  userId: string;
  name: string;
  handle: string;
  email: string;
  status: string;
  avatarUrl: string | null;
  isAdmin: boolean;
  isVerifiedOrganizer: boolean;
  canCreateOfficialEvents: boolean;
  accountType: "student" | "faculty" | "staff";
  roleVerified: boolean;
};

export function MemberRow({ m, self }: { m: M; self: boolean }) {
  const t = useTranslations("admin.members");
  const ts = useTranslations("admin.status");
  const errorText = useErrorText();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [state, setState] = useState(m);

  const toggle = (field: "isAdmin" | "roleVerified" | "isVerifiedOrganizer" | "canCreateOfficialEvents", value: boolean) => {
    const reason = window.prompt(t("reasonPrompt"));
    if (!reason || reason.trim().length < 3) return;
    setState((s) => ({ ...s, [field]: value }));
    start(async () => {
      const res = await setRoleAction({ userId: m.userId, field, value, reason });
      if (!res.ok) {
        setState((s) => ({ ...s, [field]: !value }));
        toast.error(errorText(res.error) ?? "");
      } else toast.success(t("updated"));
    });
  };

  return (
    <li className="flex flex-col gap-3 p-4 md:flex-row md:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar src={m.avatarUrl} name={m.name} size={40} />
        <div className="min-w-0">
          <p className="truncate font-medium">
            {m.name} <span className="bidi-isolate text-sm font-normal text-muted-foreground">@{m.handle}</span>
          </p>
          <p className="bidi-isolate truncate text-start text-sm text-muted-foreground">{m.email}</p>
        </div>
        <span className="ms-auto rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium md:ms-2">{ts(m.status)}</span>
      </div>
      <div className="flex flex-wrap items-center gap-4 text-sm">
        {m.accountType !== "student" && (
          <Switch label={t(`role.${m.accountType}`)} checked={state.roleVerified} disabled={pending} onChange={(v) => toggle("roleVerified", v)} />
        )}
        <Switch label={t("organizer")} checked={state.isVerifiedOrganizer} disabled={pending} onChange={(v) => toggle("isVerifiedOrganizer", v)} />
        <Switch label={t("official")} checked={state.canCreateOfficialEvents} disabled={pending} onChange={(v) => toggle("canCreateOfficialEvents", v)} />
        <Switch label={t("admin")} checked={state.isAdmin} disabled={pending || self} onChange={(v) => toggle("isAdmin", v)} />
        {m.status === "suspended" && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              const reason = window.prompt(t("reasonPrompt"));
              if (!reason) return;
              start(async () => {
                const r = await liftSuspensionAction({ userId: m.userId, reason });
                if (!r.ok) toast.error(errorText(r.error) ?? "");
                router.refresh();
              });
            }}
          >
            {t("lift")}
          </Button>
        )}
      </div>
    </li>
  );
}
