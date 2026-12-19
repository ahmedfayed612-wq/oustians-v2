"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { createGroupAction } from "@/actions/groups";
import { campusLocalToIso } from "@/lib/time";
import { useErrorText } from "@/components/auth/use-error-text";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";

export function NewGroupForm() {
  const t = useTranslations("groups");
  const router = useRouter();
  const errorText = useErrorText();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<{ code: string; field?: string } | null>(null);
  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      action={(fd) =>
        start(async () => {
          setErr(null);
          const dl = String(fd.get("deadline") ?? "");
          const r = await createGroupAction({
            title: String(fd.get("title") ?? ""),
            subject: String(fd.get("subject") ?? ""),
            deadline: dl ? campusLocalToIso(dl) : null,
          });
          if (!r.ok) return setErr({ code: r.error, field: r.field });
          router.push(`/groups/${r.data.id}`);
        })
      }
    >
      <Input label={t("fieldTitle")} name="title" required maxLength={120} placeholder={t("titlePlaceholder")} error={err?.field === "title" ? errorText(err.code) : null} />
      <Input label={t("fieldSubject")} name="subject" required maxLength={80} placeholder={t("subjectPlaceholder")} error={err?.field === "subject" ? errorText(err.code) : null} />
      <Input label={t("fieldDeadline")} name="deadline" type="datetime-local" hint={t("deadlineHint")} />
      {err && !err.field && <p className="text-sm text-destructive">{errorText(err.code)}</p>}
      <Button type="submit" size="lg" loading={pending}>
        {t("createSubmit")}
      </Button>
    </form>
  );
}
