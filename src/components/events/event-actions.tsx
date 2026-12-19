"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Flag, X } from "lucide-react";
import { cancelEventAction } from "@/actions/events";
import { ReportSheet } from "@/components/feed/report-sheet";
import { toast } from "@/components/ui/toast";
import { useErrorText } from "@/components/auth/use-error-text";

export function EventActions({ eventId, canEdit }: { eventId: string; canEdit: boolean }) {
  const t = useTranslations("events");
  const router = useRouter();
  const errorText = useErrorText();
  const [reporting, setReporting] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      {canEdit ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (!window.confirm(t("cancelConfirm"))) return;
            start(async () => {
              const r = await cancelEventAction(eventId);
              if (!r.ok) return toast.error(errorText(r.error) ?? "");
              toast.success(t("cancelledToast"));
              router.refresh();
            });
          }}
          className="flex h-10 items-center gap-2 rounded-md px-4 text-sm font-semibold text-destructive hover:bg-destructive-surface"
        >
          <X className="size-4" aria-hidden />
          {t("cancelEvent")}
        </button>
      ) : (
        <button type="button" onClick={() => setReporting(true)} className="flex h-10 items-center gap-2 rounded-md px-4 text-sm text-muted-foreground hover:bg-secondary">
          <Flag className="size-4" aria-hidden />
          {t("report")}
        </button>
      )}
      <ReportSheet open={reporting} onOpenChange={setReporting} targetType="event" targetId={eventId} />
    </>
  );
}
