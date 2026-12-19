"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ImagePlus, X } from "lucide-react";
import { saveEventAction } from "@/actions/events";
import { uploadImage } from "@/lib/upload";
import { campusLocalToIso, isoToCampusLocal } from "@/lib/time";
import { useErrorText } from "@/components/auth/use-error-text";
import { FormAlert } from "@/components/auth/auth-stage";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";

type Initial = {
  id?: string;
  title: string;
  description: string;
  category: string;
  place: string;
  startsAt: string | null;
  endsAt: string | null;
  capacity: number | null;
  coverUrl: string | null;
  isOfficial: boolean;
  isPinned: boolean;
};

export function EventForm({ initial, categories, mayOfficial }: { initial: Initial; categories: readonly string[]; mayOfficial: boolean }) {
  const t = useTranslations("eventForm");
  const tc = useTranslations("events.categories");
  const errorText = useErrorText();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<{ code: string; field?: string } | null>(null);
  const [cover, setCover] = useState<{ key: string | null; preview: string | null; progress: number | null }>({ key: undefined as unknown as null, preview: initial.coverUrl, progress: null });
  const [coverTouched, setCoverTouched] = useState(false);
  const [official, setOfficial] = useState(initial.isOfficial);
  const [pinned, setPinned] = useState(initial.isPinned);
  const fileRef = useRef<HTMLInputElement>(null);

  const onCover = (f: File) => {
    setCoverTouched(true);
    setCover({ key: null, preview: URL.createObjectURL(f), progress: 0 });
    uploadImage(f, "event", (p) => setCover((c) => ({ ...c, progress: p })))
      .then((r) => setCover((c) => ({ ...c, key: r.key, progress: null })))
      .catch((e: Error) => {
        setCover({ key: null, preview: initial.coverUrl, progress: null });
        setError({ code: e.message });
      });
  };

  const fe = (f: string) => (error?.field === f ? errorText(error.code) : null);

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      action={(fd) =>
        start(async () => {
          setError(null);
          const startsAt = campusLocalToIso(String(fd.get("startsAt") ?? ""));
          const endsRaw = String(fd.get("endsAt") ?? "");
          if (!startsAt) return setError({ code: "invalid", field: "startsAt" });
          const cap = String(fd.get("capacity") ?? "").trim();
          const res = await saveEventAction({
            id: initial.id,
            title: String(fd.get("title") ?? ""),
            description: String(fd.get("description") ?? ""),
            category: String(fd.get("category") ?? "") as never,
            place: String(fd.get("place") ?? ""),
            startsAt,
            endsAt: endsRaw ? campusLocalToIso(endsRaw) : null,
            capacity: cap ? Number(cap) : null,
            coverKey: coverTouched ? cover.key : undefined,
            isOfficial: official,
            isPinned: pinned,
          });
          if (!res.ok) return setError({ code: res.error, field: res.field });
          router.push(`/events/${res.data.id}`);
          router.refresh();
        })
      }
    >
      {error && !error.field && <FormAlert>{errorText(error.code)}</FormAlert>}
      <div>
        <span className="mb-1.5 block text-sm font-medium">{t("cover")}</span>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="relative flex aspect-[16/7] w-full items-center justify-center overflow-hidden rounded-lg border-2 border-dashed border-border bg-secondary text-muted-foreground hover:border-primary"
        >
          {cover.preview ? (
            <Image src={cover.preview} alt="" fill className="object-cover" unoptimized />
          ) : (
            <span className="flex flex-col items-center gap-2 text-sm">
              <ImagePlus className="size-7" aria-hidden />
              {t("addCover")}
            </span>
          )}
          {cover.progress !== null && (
            <span className="absolute inset-x-4 bottom-4 h-1.5 overflow-hidden rounded-full bg-black/30">
              <span className="block h-full bg-white transition-[width]" style={{ width: `${cover.progress * 100}%` }} />
            </span>
          )}
        </button>
        {cover.preview && (
          <button
            type="button"
            onClick={() => {
              setCoverTouched(true);
              setCover({ key: null, preview: null, progress: null });
            }}
            className="mt-2 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" aria-hidden /> {t("removeCover")}
          </button>
        )}
        <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={(e) => e.target.files?.[0] && onCover(e.target.files[0])} />
      </div>
      <Input label={t("title")} name="title" defaultValue={initial.title} required maxLength={120} error={fe("title")} />
      <Select
        label={t("category")}
        name="category"
        defaultValue={initial.category}
        placeholder={t("chooseCategory")}
        options={categories.map((c) => ({ value: c, label: tc(c) }))}
        error={fe("category")}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label={t("starts")} name="startsAt" type="datetime-local" defaultValue={isoToCampusLocal(initial.startsAt)} required error={fe("startsAt")} hint={t("cairoTime")} />
        <Input label={t("ends")} name="endsAt" type="datetime-local" defaultValue={isoToCampusLocal(initial.endsAt)} error={fe("endsAt")} />
      </div>
      <Input label={t("place")} name="place" defaultValue={initial.place} required hint={t("placeHint")} error={fe("place")} />
      <Textarea label={t("description")} name="description" defaultValue={initial.description} max={4000} rows={5} />
      <Input label={t("capacity")} name="capacity" type="number" min={1} inputMode="numeric" defaultValue={initial.capacity ?? ""} hint={t("capacityHint")} error={fe("capacity")} />
      {mayOfficial && (
        <div className="flex flex-col gap-3 rounded-md border border-gold/40 bg-gold-surface p-4 text-gold-foreground">
          <Switch label={t("official")} description={t("officialHint")} checked={official} onChange={setOfficial} />
          <Switch label={t("pinned")} description={t("pinnedHint")} checked={pinned} onChange={setPinned} />
        </div>
      )}
      <Button type="submit" size="lg" loading={pending} disabled={cover.progress !== null}>
        {initial.id ? t("save") : t("publish")}
      </Button>
    </form>
  );
}
