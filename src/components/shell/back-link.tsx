"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowLeft } from "lucide-react";

export function BackLink({ fallback = "/" }: { fallback?: string }) {
  const t = useTranslations("common");
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => (window.history.length > 1 ? router.back() : router.push(fallback))}
      aria-label={t("back")}
      className="grid size-10 place-items-center rounded-full hover:bg-secondary"
    >
      <ArrowLeft className="size-5 flip-rtl" aria-hidden />
    </button>
  );
}
