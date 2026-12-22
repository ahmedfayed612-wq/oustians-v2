"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { editPostAction } from "@/actions/feed";
import type { PostDTO } from "@/server/feed";
import { Sheet } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useErrorText } from "@/components/auth/use-error-text";
import { AltButton, AltSheet } from "./alt-sheet";

const MAX = 5000;

export function EditPostSheet({ post, open, onOpenChange, onSaved }: { post: PostDTO; open: boolean; onOpenChange: (o: boolean) => void; onSaved: (p: PostDTO) => void }) {
  const t = useTranslations("editPost");
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t("title")} wide>
      {open && <EditForm post={post} onDone={(p) => (onSaved(p), onOpenChange(false))} />}
    </Sheet>
  );
}

function EditForm({ post, onDone }: { post: PostDTO; onDone: (p: PostDTO) => void }) {
  const t = useTranslations("editPost");
  const errorText = useErrorText();
  const [body, setBody] = useState(post.body);
  const [alts, setAlts] = useState<Record<string, string>>(() => Object.fromEntries(post.media.map((m) => [m.id, m.alt ?? ""])));
  const [describing, setDescribing] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const locked = Boolean(post.poll && post.poll.total > 0);
  const photo = post.media.find((m) => m.id === describing);
  const empty = !body.trim() && (!post.media.length || Boolean(post.poll));

  const save = () =>
    start(async () => {
      const res = await editPostAction({ id: post.id, body, alts: post.media.map((m) => ({ id: m.id, alt: alts[m.id] })) });
      if (!res.ok || !res.data) return void toast.error(errorText(res.ok ? "not_found" : res.error) ?? "");
      toast.success(t("saved"));
      onDone(res.data);
    });

  return (
    <div className="flex flex-col gap-4 pt-1">
      <Textarea label={t("text")} value={body} onChange={(e) => setBody(e.target.value)} max={MAX} dir="auto" disabled={locked} hint={locked ? t("pollLocked") : t("kept")} className="min-h-40" />
      {post.media.length > 0 && (
        <ul className="grid grid-cols-2 gap-2">
          {post.media.map((m) => (
            <li key={m.id} className="relative aspect-[4/3] overflow-hidden rounded-md bg-muted">
              <Image src={m.url} alt={alts[m.id]} fill className="object-cover" sizes="300px" unoptimized />
              <AltButton has={Boolean(alts[m.id])} onClick={() => setDescribing(m.id)} className="absolute bottom-2 start-2" />
            </li>
          ))}
        </ul>
      )}
      <Button onClick={save} loading={pending} disabled={empty || body.length > MAX}>
        {t("save")}
      </Button>
      <AltSheet
        photo={photo ? { url: photo.url, alt: alts[photo.id] } : null}
        onClose={() => setDescribing(null)}
        onSave={(alt) => {
          setAlts((a) => ({ ...a, [describing!]: alt }));
          setDescribing(null);
        }}
      />
    </div>
  );
}
