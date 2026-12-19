"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { cancelDeletionAction } from "@/actions/onboarding";
import { Button } from "@/components/ui/button";

export function CancelDeletionButton() {
  const t = useTranslations("onboarding.deletion");
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      loading={pending}
      onClick={() =>
        start(async () => {
          await cancelDeletionAction();
          router.replace("/");
          router.refresh();
        })
      }
    >
      {t("cancel")}
    </Button>
  );
}
