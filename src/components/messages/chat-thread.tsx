"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Bell, BellOff, Copy, Info, Pencil, Reply, Send, Trash, X, Flag } from "lucide-react";
import type { AuthorDTO } from "@/server/feed";
import type { MessageDTO } from "@/server/messages";
import {
  deleteMessageAction,
  editMessageAction,
  loadMessagesAction,
  markSeenAction,
  muteConversationAction,
  reactMessageAction,
  refreshMessagesAction,
  sendMessageAction,
} from "@/actions/messages";
import { useLiveRefresh } from "@/components/shell/use-live";
import { useMe } from "@/components/shell/app-shell";
import { Avatar, GroupAvatar } from "@/components/ui/misc";
import { RichText } from "@/components/ui/rich-text";
import { Sheet } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { useErrorText } from "@/components/auth/use-error-text";
import { ReportSheet } from "@/components/feed/report-sheet";
import { MESSAGE_EMOJI } from "@/lib/reactions";
import { cn } from "@/lib/utils";
import { Ticks } from "./ticks";

const EDIT_MS = 15 * 60 * 1000;
const DELETE_MS = 60 * 60 * 1000;

type Local = MessageDTO & { local?: "sending" | "failed" };

function sameDay(a: string, b: string) {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

export function ChatThread({
  conversationId,
  other,
  group,
  initial,
  hasMore: initialMore,
  muted: initialMuted,
  canSend,
}: {
  conversationId: string;
  /** The other person in a 1:1 chat. */
  other?: AuthorDTO;
  /** Or the presentation group this chat belongs to. */
  group?: { id: string; title: string; members: AuthorDTO[] };
  initial: MessageDTO[];
  hasMore: boolean;
  muted: boolean;
  canSend: boolean;
}) {
  const t = useTranslations("chat");
  const title = group?.title ?? other!.name;
  const members = new Map((group?.members ?? []).map((m) => [m.id, m]));
  const f = useFormatter();
  const nowMs = useNow({ updateInterval: 30000 }).getTime();
  const me = useMe();
  const errorText = useErrorText();
  const [msgs, setMsgs] = useState<Local[]>(initial);
  const msgsRef = useRef(msgs);
  useEffect(() => {
    msgsRef.current = msgs;
  }, [msgs]);
  const [hasMore, setHasMore] = useState(initialMore);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<Local | null>(null);
  const [editing, setEditing] = useState<Local | null>(null);
  const [selected, setSelected] = useState<Local | null>(null);
  const [info, setInfo] = useState<Local | null>(null);
  const [reporting, setReporting] = useState<string | null>(null);
  const [muted, setMuted] = useState(initialMuted);
  const scroller = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const atBottom = useRef(true);
  const prevHeight = useRef<number | null>(null);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (prevHeight.current !== null) {
      el.scrollTop = el.scrollHeight - prevHeight.current;
      prevHeight.current = null;
    } else if (atBottom.current) el.scrollTop = el.scrollHeight;
  }, [msgs]);

  const merge = useCallback((incoming: MessageDTO[]) => {
    setMsgs((cur) => {
      const map = new Map(cur.map((m) => [m.id, m]));
      for (const m of incoming) map.set(m.id, { ...m, local: undefined });
      return [...map.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    });
  }, []);

  // Live: refetch the latest page and whatever we hold (to pick up receipts, edits, deletions).
  useLiveRefresh(
    useCallback((e) => e.type === "resync" || (e.type === "conversations" && e.ids.includes(conversationId)), [conversationId]),
    useCallback(() => {
      // Own messages still waiting for a tick, unless the latest page already brought them.
      const refresh = (have: Set<string>) => {
        const ids = msgsRef.current.filter((m) => !m.local && m.senderId === me.id && m.tick !== "seen" && !have.has(m.id)).map((m) => m.id).slice(-100);
        if (ids.length) refreshMessagesAction({ conversationId, ids }).then((r) => r.ok && merge(r.data));
      };
      // Loading the latest page while the thread is open also marks it seen.
      if (document.visibilityState === "visible")
        loadMessagesAction({ conversationId }).then((r) => {
          if (!r.ok) return;
          merge(r.data.messages);
          refresh(new Set(r.data.messages.map((m) => m.id)));
        });
      else refresh(new Set());
    }, [conversationId, merge, me.id]),
    500,
  );

  useEffect(() => {
    const onFocus = () => document.visibilityState === "visible" && void markSeenAction(conversationId);
    document.addEventListener("visibilitychange", onFocus);
    return () => document.removeEventListener("visibilitychange", onFocus);
  }, [conversationId]);

  const older = async () => {
    if (!hasMore || loadingOlder || !msgs.length) return;
    setLoadingOlder(true);
    prevHeight.current = scroller.current?.scrollHeight ?? null;
    const r = await loadMessagesAction({ conversationId, before: msgs[0].createdAt });
    setLoadingOlder(false);
    if (!r.ok) {
      prevHeight.current = null;
      return;
    }
    setHasMore(r.data.hasMore);
    merge(r.data.messages);
  };

  const send = (retry?: Local) => {
    const body = retry ? retry.body : text.trim();
    if (!body) return;
    if (editing && !retry) {
      const target = editing;
      setEditing(null);
      setText("");
      setMsgs((cur) => cur.map((m) => (m.id === target.id ? { ...m, body, editedAt: new Date().toISOString() } : m)));
      editMessageAction({ id: target.id, body }).then((r) => {
        if (!r.ok) {
          toast.error(errorText(r.error) ?? "");
          setMsgs((cur) => cur.map((m) => (m.id === target.id ? target : m)));
        } else merge([r.data]);
      });
      return;
    }
    const id = retry?.id ?? crypto.randomUUID();
    const reply = retry ? retry.replyTo : replyTo ? { id: replyTo.id, senderId: replyTo.senderId, senderName: replyTo.senderName, body: replyTo.body.slice(0, 160), deleted: replyTo.deleted } : null;
    const optimistic: Local = {
      id,
      senderId: me.id,
      senderName: me.name,
      body,
      createdAt: retry?.createdAt ?? new Date().toISOString(),
      editedAt: null,
      deleted: false,
      replyTo: reply,
      tick: "sending",
      deliveredAt: null,
      seenAt: null,
      seenBy: [],
      reactions: [],
      local: "sending",
    };
    atBottom.current = true;
    setMsgs((cur) => [...cur.filter((m) => m.id !== id), optimistic]);
    if (!retry) {
      setText("");
      setReplyTo(null);
    }
    sendMessageAction({ id, conversationId, body, replyToId: reply?.id ?? null }).then((r) => {
      if (r.ok) {
        merge([r.data]);
        window.dispatchEvent(new Event("oustians:conversations"));
      } else {
        setMsgs((cur) => cur.map((m) => (m.id === id ? { ...m, local: "failed" } : m)));
        if (r.error !== "unexpected") toast.error(errorText(r.error) ?? "");
      }
    });
    inputRef.current?.focus();
  };

  const react = (m: Local, emoji: string) => {
    const mine = m.reactions.find((r) => r.userId === me.id);
    const next = mine?.emoji === emoji ? null : emoji;
    setMsgs((cur) =>
      cur.map((x) =>
        x.id === m.id ? { ...x, reactions: [...x.reactions.filter((r) => r.userId !== me.id), ...(next ? [{ emoji: next, userId: me.id }] : [])] } : x,
      ),
    );
    setSelected(null);
    reactMessageAction({ id: m.id, emoji: next }).then((r) => r.ok && r.data && merge([r.data]));
  };

  const remove = (m: Local, forAll: boolean) => {
    setSelected(null);
    const prev = msgs;
    setMsgs((cur) => (forAll ? cur.map((x) => (x.id === m.id ? { ...x, deleted: true, body: "", reactions: [] } : x)) : cur.filter((x) => x.id !== m.id)));
    deleteMessageAction({ id: m.id, forAll }).then((r) => {
      if (!r.ok) {
        setMsgs(prev);
        toast.error(errorText(r.error) ?? "");
      }
    });
  };

  const mine = (m: Local) => m.senderId === me.id;
  const tickOf = (m: Local) => (m.local === "failed" ? "failed" : m.local === "sending" ? "sending" : m.tick);

  return (
    <div className="flex h-full w-full flex-col bg-background md:rounded-e-lg md:bg-card">
      <header className="flex items-center gap-2 border-b border-border px-2 py-2 pt-[max(env(safe-area-inset-top),0.5rem)]">
        <Link href="/messages" className="grid size-10 place-items-center rounded-full hover:bg-secondary md:hidden" aria-label={t("back")}>
          <ArrowLeft className="size-5 flip-rtl" aria-hidden />
        </Link>
        <Link href={group ? `/groups/${group.id}` : `/u/${other!.handle}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-md p-1 hover:bg-secondary">
          {group ? <GroupAvatar size={40} /> : <Avatar src={other!.avatarUrl} name={other!.name} size={40} />}
          <span className="min-w-0">
            <span className="block truncate font-semibold">{title}</span>
            {group ? (
              <span className="block truncate text-xs text-muted-foreground">{t("groupMembers", { count: group.members.length })}</span>
            ) : (
              <bdi className="bidi-isolate block truncate text-xs text-muted-foreground">@{other!.handle}</bdi>
            )}
          </span>
        </Link>
        <button
          type="button"
          onClick={() => {
            const next = !muted;
            setMuted(next);
            void muteConversationAction({ conversationId, muted: next });
            toast.info(next ? t("mutedToast") : t("unmutedToast"));
          }}
          aria-pressed={muted}
          aria-label={muted ? t("unmute") : t("mute")}
          className="grid size-10 place-items-center rounded-full text-muted-foreground hover:bg-secondary"
        >
          {muted ? <BellOff className="size-5" aria-hidden /> : <Bell className="size-5" aria-hidden />}
        </button>
      </header>

      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          if (el.scrollTop < 120) void older();
        }}
        className="flex-1 overflow-y-auto px-3 py-4"
        role="log"
        aria-live="polite"
        aria-label={t("threadLabel", { name: title })}
      >
        {hasMore && <p className="py-2 text-center text-xs text-muted-foreground">{loadingOlder ? t("loadingOlder") : ""}</p>}
        {!hasMore && msgs.length === 0 && (
          <div className="flex flex-col items-center gap-2 py-12 text-center">
            {group ? <GroupAvatar size={72} /> : <Avatar src={other!.avatarUrl} name={other!.name} size={72} />}
            <p className="font-semibold">{title}</p>
            <p className="max-w-xs text-sm text-muted-foreground">{group ? t("startGroup") : t("startTitle", { name: other!.name.split(" ")[0] })}</p>
          </div>
        )}
        <ol className="flex flex-col gap-1">
          {msgs.map((m, i) => {
            const prev = msgs[i - 1];
            const showDay = !prev || !sameDay(prev.createdAt, m.createdAt);
            const grouped = prev && prev.senderId === m.senderId && !showDay && new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() < 120000;
            const own = mine(m);
            const counts = m.reactions.reduce<Record<string, number>>((acc, r) => ((acc[r.emoji] = (acc[r.emoji] ?? 0) + 1), acc), {});
            return (
              <Fragment key={m.id}>
                {showDay && (
                  <li className="my-3 flex justify-center">
                    <span className="rounded-full bg-secondary px-3 py-1 text-xs text-muted-foreground">{f.dateTime(new Date(m.createdAt), { weekday: "long", day: "numeric", month: "long" })}</span>
                  </li>
                )}
                <motion.li
                  layout="position"
                  initial={m.local === "sending" ? { opacity: 0, y: 12, scale: 0.96 } : false}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  className={cn("flex", own ? "justify-end" : "justify-start", !grouped && "mt-2")}
                >
                  {group && !own && (
                    <span className="me-2 w-7 shrink-0 self-end" aria-hidden>
                      {(msgs[i + 1]?.senderId !== m.senderId || !sameDay(msgs[i + 1].createdAt, m.createdAt)) && <Avatar src={members.get(m.senderId)?.avatarUrl} name={m.senderName} size={28} />}
                    </span>
                  )}
                  <div className={cn("group relative max-w-[78%] sm:max-w-[65%]", m.reactions.length > 0 && "mb-3")}>
                    {group && !own && (
                      <p className={cn("mb-0.5 truncate px-1 text-start text-xs font-semibold text-muted-foreground", grouped && "sr-only")}>
                        <bdi>{m.senderName}</bdi>
                      </p>
                    )}
                    <motion.div
                      drag={m.deleted ? false : "x"}
                      dragConstraints={{ left: 0, right: 0 }}
                      dragElastic={0.25}
                      onDragEnd={(_, info) => {
                        if (Math.abs(info.offset.x) > 60 && canSend) {
                          setReplyTo(m);
                          inputRef.current?.focus();
                        }
                      }}
                      onClick={() => !m.deleted && setSelected(m)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        if (!m.deleted) setSelected(m);
                      }}
                      className={cn(
                        "relative w-full cursor-pointer rounded-[18px] px-3.5 py-2 text-start text-[15px] leading-snug",
                        own ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground",
                        own ? (grouped ? "rounded-ee-md" : "rounded-ee-md") : grouped ? "rounded-es-md" : "rounded-es-md",
                        m.deleted && "bg-transparent italic text-muted-foreground ring-1 ring-border",
                        m.local === "failed" && "opacity-70",
                      )}
                    >
                      {m.replyTo && (
                        <span className={cn("mb-1.5 block rounded-md border-s-[3px] px-2 py-1 text-xs", own ? "border-white/60 bg-white/15" : "border-primary bg-background/60")}>
                          <span className="block font-semibold">{m.replyTo.senderId === me.id ? t("you") : m.replyTo.senderName}</span>
                          <span dir="auto" className="line-clamp-2 opacity-90">
                            {m.replyTo.deleted ? t("deletedMessage") : m.replyTo.body}
                          </span>
                        </span>
                      )}
                      <span dir="auto" className="whitespace-pre-wrap break-words">
                        {m.deleted ? t("deletedMessage") : <RichText text={m.body} />}
                      </span>
                      <span className={cn("ms-2 inline-flex translate-y-0.5 items-center gap-1 align-bottom text-[11px]", own ? "text-primary-foreground/75" : "text-muted-foreground")}>
                        {m.editedAt && !m.deleted && <span>{t("edited")}</span>}
                        <time dateTime={m.createdAt}>{f.dateTime(new Date(m.createdAt), "time")}</time>
                        {own && !m.deleted && <Ticks tick={tickOf(m)} />}
                      </span>
                      {!m.deleted && (
                        <button
                          type="button"
                          onClick={(e) => (e.stopPropagation(), setSelected(m))}
                          className="sr-only rounded-full bg-card px-3 py-1 text-xs font-semibold text-foreground shadow-md focus:not-sr-only focus:absolute focus:-top-3 focus:end-2"
                        >
                          {t("messageOptions")}
                        </button>
                      )}
                    </motion.div>
                    {m.local === "failed" && (
                      <button type="button" onClick={() => send(m)} className="mt-1 block text-end text-xs font-semibold text-destructive">
                        {t("retry")}
                      </button>
                    )}
                    {m.reactions.length > 0 && (
                      <span className={cn("absolute -bottom-3 flex gap-0.5 rounded-full border border-border bg-card px-1.5 py-0.5 text-xs shadow-sm", own ? "end-2" : "start-2")}>
                        {Object.entries(counts).map(([e, n]) => (
                          <span key={e}>
                            {e}
                            {n > 1 && <span className="ms-0.5 tabular-nums">{n}</span>}
                          </span>
                        ))}
                      </span>
                    )}
                  </div>
                </motion.li>
              </Fragment>
            );
          })}
        </ol>
      </div>

      {canSend ? (
        <form
          className="border-t border-border bg-background px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-2 md:rounded-ee-lg md:bg-card"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <AnimatePresence>
            {(replyTo || editing) && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="mb-2 flex items-start gap-2 rounded-md border-s-[3px] border-primary bg-secondary px-3 py-2 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-primary">{editing ? t("editing") : t("replyingTo", { name: replyTo!.senderId === me.id ? t("you") : replyTo!.senderName })}</p>
                    <p dir="auto" className="truncate text-muted-foreground">
                      {(editing ?? replyTo)!.body}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setReplyTo(null);
                      if (editing) {
                        setEditing(null);
                        setText("");
                      }
                    }}
                    aria-label={t("cancel")}
                    className="grid size-7 place-items-center rounded-full hover:bg-background"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <div className="flex items-end gap-2">
            <label htmlFor="chat-input" className="sr-only">
              {t("write")}
            </label>
            <textarea
              ref={inputRef}
              id="chat-input"
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send();
                }
                if (e.key === "Escape") {
                  setReplyTo(null);
                  setEditing(null);
                }
              }}
              rows={1}
              maxLength={4000}
              placeholder={t("write")}
              dir="auto"
              className="max-h-36 min-h-11 flex-1 resize-none rounded-[22px] border border-input bg-card px-4 py-2.5 text-[15px] outline-none focus:border-primary"
              style={{ height: "auto" }}
              onInput={(e) => {
                const el = e.currentTarget;
                el.style.height = "auto";
                el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
              }}
            />
            <motion.button
              type="submit"
              whileTap={{ scale: 0.88 }}
              disabled={!text.trim()}
              aria-label={editing ? t("saveEdit") : t("send")}
              className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-opacity disabled:opacity-40"
            >
              <Send className="size-5 flip-rtl" aria-hidden />
            </motion.button>
          </div>
        </form>
      ) : (
        <p className="border-t border-border px-4 py-4 text-center text-sm text-muted-foreground">{group ? t("groupArchived") : t("cantSend")}</p>
      )}

      <Sheet open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)} title={t("messageOptions")}>
        {selected && (
          <div className="flex flex-col gap-2 pb-2">
            <div className="flex justify-between gap-1 rounded-full bg-secondary p-1.5" role="group" aria-label={t("reactLabel")}>
              {MESSAGE_EMOJI.map((e) => (
                <motion.button
                  key={e}
                  type="button"
                  whileTap={{ scale: 1.3 }}
                  onClick={() => react(selected, e)}
                  aria-pressed={selected.reactions.some((r) => r.userId === me.id && r.emoji === e)}
                  className="grid size-11 place-items-center rounded-full text-2xl hover:bg-background aria-pressed:bg-background"
                >
                  {e}
                </motion.button>
              ))}
            </div>
            <ul className="flex flex-col">
              {canSend && (
                <SheetItem
                  icon={<Reply className="size-5 flip-rtl" />}
                  label={t("reply")}
                  onClick={() => {
                    setReplyTo(selected);
                    setSelected(null);
                    inputRef.current?.focus();
                  }}
                />
              )}
              <SheetItem
                icon={<Copy className="size-5" />}
                label={t("copy")}
                onClick={() => {
                  void navigator.clipboard?.writeText(selected.body);
                  setSelected(null);
                  toast.info(t("copied"));
                }}
              />
              {mine(selected) && !selected.local && nowMs - new Date(selected.createdAt).getTime() < EDIT_MS && canSend && (
                <SheetItem
                  icon={<Pencil className="size-5" />}
                  label={t("edit")}
                  onClick={() => {
                    setEditing(selected);
                    setText(selected.body);
                    setSelected(null);
                    inputRef.current?.focus();
                  }}
                />
              )}
              {mine(selected) && !selected.local && (
                <SheetItem
                  icon={<Info className="size-5" />}
                  label={t("info")}
                  onClick={() => {
                    setInfo(selected);
                    setSelected(null);
                  }}
                />
              )}
              <SheetItem icon={<Trash className="size-5" />} label={t("deleteForMe")} onClick={() => remove(selected, false)} destructive />
              {mine(selected) && !selected.local && nowMs - new Date(selected.createdAt).getTime() < DELETE_MS && (
                <SheetItem icon={<Trash className="size-5" />} label={t("deleteForAll")} onClick={() => remove(selected, true)} destructive />
              )}
              {!mine(selected) && (
                <SheetItem
                  icon={<Flag className="size-5" />}
                  label={t("report")}
                  onClick={() => {
                    setReporting(selected.id);
                    setSelected(null);
                  }}
                />
              )}
            </ul>
          </div>
        )}
      </Sheet>

      <Sheet open={Boolean(info)} onOpenChange={(o) => !o && setInfo(null)} title={t("info")}>
        {info && (
          <dl className="flex flex-col gap-4 pb-4">
            <InfoRow label={t("tick.sent")} value={f.dateTime(new Date(info.createdAt), "long")} tick="sent" />
            <InfoRow label={t("tick.delivered")} value={info.deliveredAt ? f.dateTime(new Date(info.deliveredAt), "long") : t("notYet")} tick="delivered" />
            <InfoRow label={t("tick.seen")} value={info.seenAt ? f.dateTime(new Date(info.seenAt), "long") : t("notYet")} tick="seen" />
            {group && info.seenBy.length > 0 && (
              <div>
                <dt className="mb-2 text-sm font-semibold">{t("seenBy", { count: info.seenBy.length, total: members.size - 1 })}</dt>
                <dd>
                  <ul className="flex flex-col gap-2">
                    {info.seenBy.map((s) => (
                      <li key={s.id} className="flex items-center gap-3 text-sm">
                        <Avatar src={members.get(s.id)?.avatarUrl} name={s.name} size={28} />
                        <span className="min-w-0 flex-1 truncate">{s.name}</span>
                        <time dateTime={s.at} className="text-muted-foreground">
                          {f.dateTime(new Date(s.at), "time")}
                        </time>
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            )}
          </dl>
        )}
      </Sheet>

      {reporting && <ReportSheet open onOpenChange={(o) => !o && setReporting(null)} targetType="message" targetId={reporting} />}
    </div>
  );
}

function SheetItem({ icon, label, onClick, destructive }: { icon: React.ReactNode; label: string; onClick: () => void; destructive?: boolean }) {
  return (
    <li>
      <button type="button" onClick={onClick} className={cn("flex w-full items-center gap-3 rounded-md px-3 py-3 text-start hover:bg-secondary", destructive && "text-destructive")}>
        <span aria-hidden>{icon}</span>
        {label}
      </button>
    </li>
  );
}

function InfoRow({ label, value, tick }: { label: string; value: string; tick: "sent" | "delivered" | "seen" }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-9 place-items-center rounded-full bg-secondary text-primary">
        <Ticks tick={tick} className="[&_svg]:size-4" />
      </span>
      <div>
        <dt className="text-sm font-semibold">{label}</dt>
        <dd className="text-sm text-muted-foreground">{value}</dd>
      </div>
    </div>
  );
}
