"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { Ellipsis, Flag, MessageSquare, Pencil, Pin, PinOff, Trash } from "lucide-react";
import { deletePostAction, pinPostAction, restorePostAction } from "@/actions/feed";
import type { PostDTO } from "@/server/feed";
import { Avatar, VerifiedTick } from "@/components/ui/misc";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { useErrorText } from "@/components/auth/use-error-text";
import { cn } from "@/lib/utils";
import { ReactionBar } from "./reactions";
import { ReportSheet } from "./report-sheet";
import { CommentThread } from "./comments";
import { MediaViewer } from "./media-viewer";
import { Poll } from "./poll";
import { EditPostSheet } from "./edit-post";
import { RichText } from "@/components/ui/rich-text";
import { ShareButton } from "@/components/share/share-button";

export function AuthorLine({ author, at, extra, edited }: { author: PostDTO["author"]; at: string; extra?: React.ReactNode; edited?: string | null }) {
  const t = useTranslations("feed");
  const f = useFormatter();
  const now = useNow({ updateInterval: 60000 });
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Link href={`/u/${author.handle}`} className="shrink-0">
        <Avatar src={author.avatarUrl} name={author.name} size={42} />
      </Link>
      <div className="min-w-0">
        <div className="flex min-w-0 items-center gap-1">
          <Link href={`/u/${author.handle}`} className="truncate font-semibold hover:underline">
            {author.name}
          </Link>
          {author.verified && <VerifiedTick />}
          {extra}
        </div>
        <p className="truncate text-[13px] text-muted-foreground">
          <bdi className="bidi-isolate">@{author.handle}</bdi>
          <span aria-hidden> · </span>
          <time dateTime={at} title={f.dateTime(new Date(at), "long")}>
            {f.relativeTime(new Date(Math.min(new Date(at).getTime(), now.getTime())), now)}
          </time>
          {edited && (
            <span title={f.dateTime(new Date(edited), "long")}>
              <span aria-hidden> · </span>
              {t("edited")}
            </span>
          )}
        </p>
      </div>
    </div>
  );
}

function MediaGrid({ media, onOpen }: { media: PostDTO["media"]; onOpen: (i: number) => void }) {
  const t = useTranslations("feed");
  if (!media.length) return null;
  const n = media.length;
  return (
    <div
      className={cn(
        "mt-3 grid gap-1 overflow-hidden rounded-md",
        n === 1 ? "grid-cols-1" : "grid-cols-2",
        n === 3 && "grid-rows-2",
      )}
    >
      {media.map((m, i) => (
        <button
          key={i}
          type="button"
          onClick={() => onOpen(i)}
          aria-label={m.alt ? `${m.alt} (${t("openPhoto", { n: i + 1, total: n })})` : t("openPhoto", { n: i + 1, total: n })}
          className={cn(
            "relative overflow-hidden bg-muted",
            n === 1 ? "max-h-[520px]" : "aspect-square",
            n === 3 && i === 0 && "row-span-2 aspect-auto",
          )}
          style={n === 1 ? { aspectRatio: `${m.width} / ${m.height}` } : undefined}
        >
          <Image
            src={m.url}
            alt=""
            fill
            sizes="(min-width: 768px) 600px, 100vw"
            className="object-cover transition-transform duration-500 hover:scale-[1.02]"
            placeholder={m.blur ? "blur" : "empty"}
            blurDataURL={m.blur ?? undefined}
            unoptimized
          />
        </button>
      ))}
    </div>
  );
}

function PostBody({ body }: { body: string }) {
  const t = useTranslations("feed");
  const [open, setOpen] = useState(false);
  if (!body) return null;
  const long = body.length > 420;
  return (
    <div className="mt-3">
      <p dir="auto" className={cn("whitespace-pre-wrap break-words text-[15px] leading-relaxed", long && !open && "line-clamp-6")}>
        <RichText text={body} className="text-primary" />
      </p>
      {long && (
        <button type="button" onClick={() => setOpen((o) => !o)} className="mt-1 text-sm font-semibold text-primary hover:underline">
          {open ? t("showLess") : t("showMore")}
        </button>
      )}
    </div>
  );
}

export function PostCard({ post: initialPost, onRemoved, defaultOpenComments }: { post: PostDTO; onRemoved?: (id: string, restore?: () => void) => void; defaultOpenComments?: boolean }) {
  const t = useTranslations("feed");
  const errorText = useErrorText();
  const [saved, setSaved] = useState<PostDTO | null>(null);
  const post = saved ?? initialPost;
  const [editing, setEditing] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(Boolean(defaultOpenComments));
  const [commentCount, setCommentCount] = useState(post.commentCount);
  const [viewer, setViewer] = useState<number | null>(null);
  const [hidden, setHidden] = useState(false);
  const [pinned, setPinned] = useState(post.pinned);
  const [, start] = useTransition();

  const togglePin = () =>
    start(async () => {
      const next = !pinned;
      const res = await pinPostAction({ postId: post.id, pinned: next });
      if (!res.ok) return void toast.error(errorText(res.error) ?? "");
      setPinned(next);
      toast.success(t(next ? "pinnedToast" : "unpinnedToast"));
    });

  const remove = () => {
    setHidden(true);
    start(async () => {
      const res = await deletePostAction(post.id);
      if (!res.ok) {
        setHidden(false);
        return toast.error(errorText(res.error) ?? "");
      }
      toast.success(t("deleted"), {
        onUndo: () => {
          setHidden(false);
          void restorePostAction(post.id);
        },
      });
      onRemoved?.(post.id);
    });
  };

  return (
    <AnimatePresence initial={false}>
      {!hidden && (
        <motion.article
          layout
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, height: 0, marginBottom: 0, transition: { duration: 0.25 } }}
          className="rounded-lg border border-border bg-card p-4 shadow-sm md:p-5"
          aria-labelledby={`post-${post.id}-by`}
        >
          {pinned && (
            <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-primary">
              <Pin className="size-3.5" aria-hidden />
              {t("pinned")}
            </p>
          )}
          <header className="flex items-start justify-between gap-3">
            <div id={`post-${post.id}-by`} className="min-w-0 flex-1">
              <AuthorLine author={post.author} at={post.createdAt} edited={post.editedAt} />
            </div>
            <Menu>
              <MenuTrigger
                className="-me-2 grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-secondary"
                aria-label={t("postOptions")}
              >
                <Ellipsis className="size-5" aria-hidden />
              </MenuTrigger>
              <MenuContent>
                {post.canPin && (
                  <MenuItem onSelect={togglePin} icon={pinned ? <PinOff className="size-4" aria-hidden /> : <Pin className="size-4" aria-hidden />}>
                    {t(pinned ? "unpin" : "pin")}
                  </MenuItem>
                )}
                {post.mine && (
                  <MenuItem onSelect={() => setEditing(true)} icon={<Pencil className="size-4" aria-hidden />}>
                    {t("edit")}
                  </MenuItem>
                )}
                {post.mine ? (
                  <MenuItem destructive onSelect={remove} icon={<Trash className="size-4" aria-hidden />}>
                    {t("delete")}
                  </MenuItem>
                ) : (
                  <MenuItem onSelect={() => setReporting(true)} icon={<Flag className="size-4" aria-hidden />}>
                    {t("report")}
                  </MenuItem>
                )}
              </MenuContent>
            </Menu>
          </header>
          <PostBody body={post.body} />
          {post.poll && <Poll postId={post.id} initial={post.poll} question={post.body} mine={post.mine} />}
          <MediaGrid media={post.media} onOpen={setViewer} />
          <footer className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
            <ReactionBar targetType="post" targetId={post.id} initialMine={post.myReaction} initialCount={post.reactionCount} />
            <div className="flex items-center">
              <button
                type="button"
                onClick={() => setCommentsOpen((o) => !o)}
                aria-expanded={commentsOpen}
                className="flex h-9 items-center gap-1.5 rounded-full px-3 text-sm text-muted-foreground hover:bg-secondary"
              >
                <MessageSquare className="size-[18px]" aria-hidden />
                {commentCount > 0 ? t("comments", { count: commentCount }) : t("comment")}
              </button>
              <ShareButton path={`/p/${post.id}`} label={t("share")} className="size-9 rounded-full" />
            </div>
          </footer>
          <AnimatePresence initial={false}>
            {commentsOpen && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <CommentThread postId={post.id} onCount={setCommentCount} />
              </motion.div>
            )}
          </AnimatePresence>
          <ReportSheet open={reporting} onOpenChange={setReporting} targetType="post" targetId={post.id} />
          {post.mine && <EditPostSheet post={post} open={editing} onOpenChange={setEditing} onSaved={setSaved} />}
          {viewer !== null && <MediaViewer media={post.media} start={viewer} onClose={() => setViewer(null)} />}
        </motion.article>
      )}
    </AnimatePresence>
  );
}
