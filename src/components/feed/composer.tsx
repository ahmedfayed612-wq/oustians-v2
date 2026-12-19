"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { ImagePlus, RotateCw, X } from "lucide-react";
import { createPostAction, discardUploadsAction } from "@/actions/feed";
import { uploadImage, type Uploaded } from "@/lib/upload";
import { useErrorText } from "@/components/auth/use-error-text";
import { Avatar } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useMe } from "@/components/shell/app-shell";
import { cn } from "@/lib/utils";

type Slot = { id: string; file: File; preview: string; progress: number; state: "uploading" | "done" | "error"; result?: Uploaded; error?: string };

const MAX = 5000;

export function Composer() {
  const t = useTranslations("composer");
  const me = useMe();
  const router = useRouter();
  const errorText = useErrorText();
  const [text, setText] = useState("");
  const [slots, setSlots] = useState<Slot[]>([]);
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
      .map((file) => ({ id: crypto.randomUUID(), file, preview: URL.createObjectURL(file), progress: 0, state: "uploading" as const }));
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
  const canPost = !busy && !broken && (text.trim().length > 0 || slots.length > 0) && text.length <= MAX;

  const submit = () =>
    start(async () => {
      const res = await createPostAction({
        id: postId,
        body: text,
        images: slots.map((s) => ({ key: s.result!.key, width: s.result!.width, height: s.result!.height, blurDataUrl: s.result!.blurDataUrl })),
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
            placeholder={t("placeholder", { name: me.name.split(" ")[0] })}
            rows={5}
            dir="auto"
            className="w-full resize-none bg-transparent pt-2 text-lg leading-relaxed outline-none placeholder:text-muted-foreground/70"
          />
        </div>
      </div>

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
                <Image src={s.preview} alt="" fill className={cn("object-cover transition-opacity", s.state !== "done" && "opacity-60")} unoptimized />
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
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={slots.length >= 4}
            className="flex h-10 items-center gap-2 rounded-full px-3 text-sm font-medium text-primary hover:bg-secondary disabled:opacity-40"
          >
            <ImagePlus className="size-5" aria-hidden />
            {t("addPhotos", { count: slots.length })}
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
    </div>
  );
}
