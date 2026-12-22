"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { ChartBar, ImagePlus, Plus, RotateCw, X } from "lucide-react";
import { createPostAction, discardUploadsAction } from "@/actions/feed";
import { uploadImage, type Uploaded } from "@/lib/upload";
import { useErrorText } from "@/components/auth/use-error-text";
import { Avatar } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useMe } from "@/components/shell/app-shell";
import { cn } from "@/lib/utils";
import { AltButton, AltSheet } from "./alt-sheet";

type Slot = { id: string; file: File; preview: string; progress: number; state: "uploading" | "done" | "error"; result?: Uploaded; error?: string; alt: string };

const MAX = 5000;
const DAYS = [1, 3, 7] as const;
type PollDraft = { options: string[]; days: (typeof DAYS)[number] };

export function Composer() {
  const t = useTranslations("composer");
  const me = useMe();
  const router = useRouter();
  const errorText = useErrorText();
  const [text, setText] = useState("");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [poll, setPoll] = useState<PollDraft | null>(null);
  const [describing, setDescribing] = useState<string | null>(null);
  const [postId] = useState(() => crypto.randomUUID());
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const upload = (slot: Slot) => {
    setSlots((s) => s.map((x) => (x.id === slot.id ? { ...x, state: "uploading", progress: 0, error: undefined } : x)));
    uploadImage(slot.file, "post", (p) => setSlots((s) => s.map((x) => (x.id === slot.id ? { ...x, progress: p } : x))))
      .then((result) => setSlots((s) => s.map((x) => (x.id === slot.id ? { ...x, state: "done", progress: 1, result } : x))))
      .catch((e: Error) => setSlots((s) => s.map((x) => (x.id === slot.id ? { ...x, state: "error", error: e.message } : x))));
  };

  const add = (files: FileList | null) => {
    if (!files) return;
    const room = 4 - slots.length;
    if (files.length > room) toast.error(errorText("too_many_images") ?? "");
    const next = Array.from(files)
      .slice(0, room)
      .map((file) => ({ id: crypto.randomUUID(), file, preview: URL.createObjectURL(file), progress: 0, state: "uploading" as const, alt: "" }));
    setSlots((s) => [...s, ...next]);
    next.forEach(upload);
  };

  const removeSlot = (id: string) => {
    const s = slots.find((x) => x.id === id);
    setSlots((all) => all.filter((x) => x.id !== id));
    if (s?.result) void discardUploadsAction([s.result.key]);
  };

  const busy = slots.some((s) => s.state === "uploading");
  const broken = slots.some((s) => s.state === "error");
  const choices = poll?.options.map((o) => o.trim()).filter(Boolean) ?? [];
  const canPost = !busy && !broken && (text.trim().length > 0 || (slots.length > 0 && !poll)) && (!poll || choices.length >= 2) && text.length <= MAX;
  const photo = slots.find((s) => s.id === describing);

  const submit = () =>
    start(async () => {
      const res = await createPostAction({
        id: postId,
        body: text,
        images: slots.map((s) => ({ key: s.result!.key, width: s.result!.width, height: s.result!.height, blurDataUrl: s.result!.blurDataUrl, alt: s.alt })),
        poll: poll ? { options: choices, days: poll.days } : null,
      });
      if (!res.ok) return toast.error(errorText(res.error) ?? "");
      toast.success(t("posted"));
      router.push("/");
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-3">
        <Avatar src={me.avatarUrl} name={me.name} size={44} />
        <div className="flex-1">
          <label htmlFor="post-body" className="sr-only">
            {t("label")}
          </label>
          <textarea
            id="post-body"
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={poll ? t("pollPlaceholder") : t("placeholder", { name: me.name.split(" ")[0] })}
            rows={5}
            dir="auto"
            className="w-full resize-none bg-transparent pt-2 text-lg leading-relaxed outline-none placeholder:text-muted-foreground/70"
          />
        </div>
      </div>

      <AnimatePresence initial={false}>
        {poll && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <PollEditor poll={poll} onChange={setPoll} />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {slots.length > 0 && (
          <motion.ul layout className={cn("grid gap-2", slots.length === 1 ? "grid-cols-1" : "grid-cols-2")}>
            {slots.map((s) => (
              <motion.li
                key={s.id}
                layout
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="relative aspect-square overflow-hidden rounded-md bg-muted"
              >
                <Image src={s.preview} alt={s.alt} fill className={cn("object-cover transition-opacity", s.state !== "done" && "opacity-60")} unoptimized />
                {s.state === "done" && <AltButton has={Boolean(s.alt)} onClick={() => setDescribing(s.id)} className="absolute bottom-2 start-2" />}
                {s.state === "uploading" && (
                  <div className="absolute inset-x-3 bottom-3 h-1.5 overflow-hidden rounded-full bg-black/30" role="progressbar" aria-valuenow={Math.round(s.progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={t("uploading")}>
                    <motion.div className="h-full rounded-full bg-white" animate={{ width: `${Math.round(s.progress * 100)}%` }} />
                  </div>
                )}
                {s.state === "error" && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/55 p-3 text-center text-sm text-white">
                    <p>{errorText(s.error === "network" ? "unexpected" : s.error)}</p>
                    <button type="button" onClick={() => upload(s)} className="flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1.5 font-semibold">
                      <RotateCw className="size-4" aria-hidden />
                      {t("retry")}
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => removeSlot(s.id)}
                  aria-label={t("removePhoto")}
                  className="absolute end-2 top-2 grid size-8 place-items-center rounded-full bg-black/55 text-white"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </motion.li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>

      <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
        <div className="-ms-2 flex items-center sm:gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={slots.length >= 4}
            className="flex h-10 items-center gap-2 rounded-full px-3 text-sm font-medium text-primary hover:bg-secondary disabled:opacity-40"
          >
            <ImagePlus className="size-5" aria-hidden />
            {t("addPhotos", { count: slots.length })}
          </button>
          <button
            type="button"
            onClick={() => setPoll(poll ? null : { options: ["", ""], days: 1 })}
            aria-pressed={Boolean(poll)}
            className={cn("flex h-10 items-center gap-2 rounded-full px-3 text-sm font-medium text-primary hover:bg-secondary", poll && "bg-secondary")}
          >
            <ChartBar className="size-5" aria-hidden />
            {t("poll")}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif"
            multiple
            className="sr-only"
            onChange={(e) => {
              add(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
        <div className="flex items-center gap-3">
          <span className={cn("text-sm tabular-nums", text.length > MAX ? "text-destructive" : "text-muted-foreground")} aria-live="polite">
            {text.length > MAX - 300 ? `${text.length}/${MAX}` : ""}
          </span>
          <Button onClick={submit} disabled={!canPost} loading={pending}>
            {busy ? t("waitUploads") : t("post")}
          </Button>
        </div>
      </div>
      <AltSheet
        photo={photo ? { url: photo.preview, alt: photo.alt } : null}
        onClose={() => setDescribing(null)}
        onSave={(alt) => {
          setSlots((all) => all.map((x) => (x.id === describing ? { ...x, alt } : x)));
          setDescribing(null);
        }}
      />
    </div>
  );
}

function PollEditor({ poll, onChange }: { poll: PollDraft; onChange: (p: PollDraft | null) => void }) {
  const t = useTranslations("composer");
  const set = (options: string[]) => onChange({ ...poll, options });
  return (
    <fieldset className="rounded-md border border-border p-3">
      <legend className="sr-only">{t("poll")}</legend>
      <ul className="flex flex-col gap-2">
        {poll.options.map((o, i) => (
          <li key={i} className="flex items-center gap-1">
            <input
              value={o}
              onChange={(e) => set(poll.options.map((x, k) => (k === i ? e.target.value : x)))}
              maxLength={80}
              dir="auto"
              aria-label={t("pollOption", { n: i + 1 })}
              placeholder={t("pollOption", { n: i + 1 })}
              className="h-11 min-w-0 flex-1 rounded-md border border-input bg-card px-3.5 text-[15px] outline-none focus:border-primary"
            />
            {poll.options.length > 2 && (
              <button type="button" onClick={() => set(poll.options.filter((_, k) => k !== i))} aria-label={t("pollRemoveOption", { n: i + 1 })} className="grid size-10 place-items-center rounded-full text-muted-foreground hover:bg-secondary">
                <X className="size-4" aria-hidden />
              </button>
            )}
          </li>
        ))}
      </ul>
      {poll.options.length < 4 && (
        <button type="button" onClick={() => set([...poll.options, ""])} className="mt-2 flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-primary hover:bg-secondary">
          <Plus className="size-4" aria-hidden />
          {t("pollAddOption")}
        </button>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3" role="radiogroup" aria-label={t("pollLength")}>
        <span className="me-1 text-sm text-muted-foreground" aria-hidden>
          {t("pollLength")}
        </span>
        {DAYS.map((d) => (
          <button
            key={d}
            type="button"
            role="radio"
            aria-checked={poll.days === d}
            onClick={() => onChange({ ...poll, days: d })}
            className={cn("h-9 rounded-full border px-3.5 text-sm", poll.days === d ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-secondary")}
          >
            {t("pollDays", { count: d })}
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{t("pollNote")}</p>
    </fieldset>
  );
}
