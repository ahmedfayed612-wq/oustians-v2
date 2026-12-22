"use client";

import Image from "next/image";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Sheet } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const ALT_MAX = 500;

/** Write what a photo shows, next to the photo. Screen readers read it aloud. */
export function AltSheet({ photo, onSave, onClose }: { photo: { url: string; alt: string } | null; onSave: (alt: string) => void; onClose: () => void }) {
  const t = useTranslations("alt");
  return (
    <Sheet open={Boolean(photo)} onOpenChange={(o) => !o && onClose()} title={t("title")} description={t("help")}>
      {photo && <AltForm photo={photo} onSave={onSave} />}
    </Sheet>
  );
}

function AltForm({ photo, onSave }: { photo: { url: string; alt: string }; onSave: (alt: string) => void }) {
  const t = useTranslations("alt");
  const [text, setText] = useState(photo.alt);
  return (
    <form
      className="flex flex-col gap-4 pt-1"
      onSubmit={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onSave(text.trim());
      }}
    >
      <div className="relative h-52 overflow-hidden rounded-md bg-muted">
        <Image src={photo.url} alt="" fill className="object-contain" unoptimized />
      </div>
      <Textarea label={t("label")} value={text} onChange={(e) => setText(e.target.value)} max={ALT_MAX} dir="auto" autoFocus placeholder={t("placeholder")} />
      <Button type="submit" disabled={text.trim().length > ALT_MAX}>
        {t("save")}
      </Button>
    </form>
  );
}

export function AltButton({ has, onClick, className }: { has: boolean; onClick: () => void; className?: string }) {
  const t = useTranslations("alt");
  return (
    <button type="button" onClick={onClick} className={cn("rounded-full bg-black/65 px-3 py-1.5 text-xs font-semibold text-white hover:bg-black/80", className)}>
      {has ? t("edit") : t("add")}
    </button>
  );
}
