"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { reportAction } from "@/actions/social";
import { useErrorText } from "@/components/auth/use-error-text";
import { Sheet } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";

const REASONS = ["spam", "harassment", "hate", "nudity", "violence", "impersonation", "misinformation", "other"] as const;

export function ReportSheet({
  open,
  onOpenChange,
  targetType,
  targetId,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  targetType: "post" | "comment" | "message" | "profile" | "event" | "story";
  targetId: string;
}) {
  const t = useTranslations("report");
  const errorText = useErrorText();
  const [reason, setReason] = useState<(typeof REASONS)[number] | null>(null);
  const [details, setDetails] = useState("");
  const [pending, start] = useTransition();
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t("title")} description={t("body")}>
      <form
        className="flex flex-col gap-4 pt-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!reason) return;
          start(async () => {
            const res = await reportAction({ targetType, targetId, reason, details: details || undefined });
            if (!res.ok) return toast.error(errorText(res.error) ?? "");
            toast.success(t("sent"));
            onOpenChange(false);
            setReason(null);
            setDetails("");
          });
        }}
      >
        <fieldset className="flex flex-col gap-1">
          <legend className="sr-only">{t("reasonLabel")}</legend>
          {REASONS.map((r) => (
            <label
              key={r}
              className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-3 hover:bg-secondary has-[:checked]:bg-secondary"
            >
              <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} className="size-4 accent-[var(--primary)]" />
              <span className="text-[15px]">{t(`reasons.${r}`)}</span>
            </label>
          ))}
        </fieldset>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("details")}
          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            maxLength={500}
            rows={2}
            className="rounded-md border border-input bg-background px-3 py-2 font-normal outline-none focus:border-primary"
          />
        </label>
        <p className="text-sm text-muted-foreground">{t("whatHappens")}</p>
        <Button type="submit" size="lg" disabled={!reason} loading={pending}>
          {t("submit")}
        </Button>
      </form>
    </Sheet>
  );
}
