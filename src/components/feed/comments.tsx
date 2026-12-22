"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { Send, Trash, Flag, Reply } from "lucide-react";
import { addCommentAction, deleteCommentAction, loadCommentsAction } from "@/actions/feed";
import type { CommentDTO } from "@/server/feed";
import { Avatar, ErrorState, Skeleton } from "@/components/ui/misc";
import { toast } from "@/components/ui/toast";
import { RichText } from "@/components/ui/rich-text";
import { useErrorText } from "@/components/auth/use-error-text";
import { useMe } from "@/components/shell/app-shell";
import { ReactionBar } from "./reactions";
import { ReportSheet } from "./report-sheet";

function CommentRow({
  c,
  onReply,
  onDelete,
}: {
  c: CommentDTO;
  onReply: (c: CommentDTO) => void;
  onDelete: (id: string) => void;
}) {
  const t = useTranslations("feed");
  const f = useFormatter();
  const now = useNow({ updateInterval: 60000 });
  const [reporting, setReporting] = useState(false);
  return (
    <motion.li layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex gap-2.5">
      <Link href={`/u/${c.author.handle}`} className="shrink-0">
        <Avatar src={c.author.avatarUrl} name={c.author.name} size={c.parentId ? 28 : 34} />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="rounded-md bg-secondary px-3 py-2">
          <p className="text-sm font-semibold">{c.author.name}</p>
          {c.deleted ? (
            <p className="text-sm italic text-muted-foreground">{t("commentDeleted")}</p>
          ) : (
            <p dir="auto" className="whitespace-pre-wrap break-words text-sm">
              <RichText text={c.body} className="text-primary" />
            </p>
          )}
        </div>
        {!c.deleted && (
          <div className="mt-1 flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
            <span className="px-1">{f.relativeTime(new Date(Math.min(new Date(c.createdAt).getTime(), now.getTime())), now)}</span>
            <ReactionBar targetType="comment" targetId={c.id} initialMine={c.myReaction} initialCount={c.reactionCount} compact />
            <button type="button" onClick={() => onReply(c)} className="flex h-8 items-center gap-1 rounded-full px-2 hover:bg-secondary">
              <Reply className="size-3.5 flip-rtl" aria-hidden />
              {t("reply")}
            </button>
            {c.mine ? (
              <button type="button" onClick={() => onDelete(c.id)} className="flex h-8 items-center gap-1 rounded-full px-2 hover:bg-secondary" aria-label={t("deleteComment")}>
                <Trash className="size-3.5" aria-hidden />
              </button>
            ) : (
              <button type="button" onClick={() => setReporting(true)} className="flex h-8 items-center gap-1 rounded-full px-2 hover:bg-secondary" aria-label={t("reportComment")}>
                <Flag className="size-3.5" aria-hidden />
              </button>
            )}
          </div>
        )}
        <ReportSheet open={reporting} onOpenChange={setReporting} targetType="comment" targetId={c.id} />
      </div>
    </motion.li>
  );
}

export function CommentThread({ postId, onCount }: { postId: string; onCount: (n: number) => void }) {
  const t = useTranslations("feed");
  const me = useMe();
  const errorText = useErrorText();
  const [items, setItems] = useState<CommentDTO[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<CommentDTO | null>(null);
  const [pending, start] = useTransition();

  const load = () => {
    setFailed(false);
    loadCommentsAction(postId).then((r) => (r.ok ? setItems(r.data) : setFailed(true)));
  };
  useEffect(() => {
    let live = true;
    loadCommentsAction(postId).then((r) => live && (r.ok ? setItems(r.data) : setFailed(true)));
    return () => {
      live = false;
    };
  }, [postId]);

  const set = (list: CommentDTO[]) => {
    setItems(list);
    onCount(list.filter((c) => !c.deleted).length);
  };

  const submit = () => {
    const body = text.trim();
    if (!body) return;
    start(async () => {
      const res = await addCommentAction({ postId, parentId: replyTo?.id ?? null, body });
      if (!res.ok) return toast.error(errorText(res.error) ?? "");
      setText("");
      setReplyTo(null);
      set(res.data.comments);
    });
  };

  const remove = (id: string) =>
    start(async () => {
      const res = await deleteCommentAction(id);
      if (!res.ok) return toast.error(errorText(res.error) ?? "");
      set(res.data);
    });

  const top = items?.filter((c) => !c.parentId) ?? [];
  return (
    <div className="mt-3 border-t border-border pt-3">
      {failed ? (
        <ErrorState onRetry={load} />
      ) : !items ? (
        <div className="flex flex-col gap-3" aria-busy>
          <Skeleton className="h-12 w-3/4" />
          <Skeleton className="h-12 w-2/3" />
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {top.length === 0 && <li className="py-2 text-sm text-muted-foreground">{t("noComments")}</li>}
          {top.map((c) => (
            <li key={c.id}>
              <ul className="flex flex-col gap-2">
                <CommentRow c={c} onReply={setReplyTo} onDelete={remove} />
                {items
                  .filter((r) => r.parentId === c.id)
                  .map((r) => (
                    <li key={r.id} className="ms-11">
                      <ul>
                        <CommentRow c={r} onReply={() => setReplyTo(c)} onDelete={remove} />
                      </ul>
                    </li>
                  ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      <form
        className="mt-3 flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Avatar src={me.avatarUrl} name={me.name} size={32} />
        <div className="flex-1">
          <AnimatePresence>
            {replyTo && (
              <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="mb-1 text-xs text-muted-foreground">
                {t("replyingTo", { name: replyTo.author.name })}{" "}
                <button type="button" onClick={() => setReplyTo(null)} className="font-semibold text-primary">
                  {t("cancelReply")}
                </button>
              </motion.p>
            )}
          </AnimatePresence>
          <label htmlFor={`c-${postId}`} className="sr-only">
            {t("writeComment")}
          </label>
          <textarea
            id={`c-${postId}`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            rows={1}
            maxLength={2000}
            placeholder={t("writeComment")}
            dir="auto"
            className="max-h-32 min-h-10 w-full resize-none rounded-[20px] border border-input bg-background px-4 py-2 text-sm outline-none focus:border-primary"
          />
        </div>
        <button
          type="submit"
          disabled={!text.trim() || pending}
          aria-label={t("sendComment")}
          className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-opacity disabled:opacity-40"
        >
          <Send className="size-4 flip-rtl" aria-hidden />
        </button>
      </form>
    </div>
  );
}
