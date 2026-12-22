"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Ban, BellOff, Ellipsis, Flag, MessageCircle, Pencil, Bell, Share2 } from "lucide-react";
import { blockAction, setMuteAction, unblockAction } from "@/actions/social";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/dialog";
import { ShareButton, useShare } from "@/components/share/share-button";
import { ReportSheet } from "@/components/feed/report-sheet";
import { toast } from "@/components/ui/toast";
import { useErrorText } from "@/components/auth/use-error-text";
import { Button } from "@/components/ui/button";
import { ConnectButton, type ConnState } from "./connect-button";

export function ProfileActions({
  userId,
  handle,
  name,
  self,
  connection,
  retryAt,
  muted,
  blockedByMe,
}: {
  userId: string;
  handle: string;
  name: string;
  self: boolean;
  connection: ConnState;
  retryAt: string | null;
  muted: boolean;
  blockedByMe: boolean;
}) {
  const t = useTranslations("profile");
  const share = useShare();
  const router = useRouter();
  const errorText = useErrorText();
  const [reporting, setReporting] = useState(false);
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, done: string) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) return toast.error(errorText((r as { error: string }).error) ?? "");
      toast.success(done);
      router.refresh();
    });

  if (self)
    return (
      <div className="flex items-center gap-2">
        <Link href="/settings" className="flex h-10 items-center gap-2 rounded-md border border-border px-4 text-sm font-semibold hover:bg-secondary">
          <Pencil className="size-4" aria-hidden />
          {t("edit")}
        </Link>
        <ShareButton path={`/u/${handle}`} label={t("share")} className="size-10 rounded-md border border-border" />
      </div>
    );

  if (blockedByMe)
    return (
      <Button variant="outline" loading={pending} onClick={() => run(() => unblockAction(userId), t("unblocked"))}>
        {t("unblock")}
      </Button>
    );

  return (
    <div className="flex items-center gap-2">
      <ConnectButton userId={userId} initial={connection} retryAt={retryAt} />
      {connection === "connected" && (
        <Link href={`/messages/new?to=${userId}`} className="flex h-10 items-center gap-2 rounded-md border border-border px-4 text-sm font-semibold hover:bg-secondary">
          <MessageCircle className="size-4" aria-hidden />
          {t("message")}
        </Link>
      )}
      <Menu>
        <MenuTrigger className="grid size-10 place-items-center rounded-md border border-border hover:bg-secondary" aria-label={t("more")}>
          <Ellipsis className="size-5" aria-hidden />
        </MenuTrigger>
        <MenuContent>
          <MenuItem onSelect={() => void share(`/u/${handle}`)} icon={<Share2 className="size-4" aria-hidden />}>
            {t("share")}
          </MenuItem>
          <MenuItem
            onSelect={() => run(() => setMuteAction({ userId, muted: !muted }), muted ? t("unmuted", { name }) : t("muted", { name }))}
            icon={muted ? <Bell className="size-4" aria-hidden /> : <BellOff className="size-4" aria-hidden />}
          >
            {muted ? t("unmute") : t("mute")}
          </MenuItem>
          <MenuItem onSelect={() => setReporting(true)} icon={<Flag className="size-4" aria-hidden />}>
            {t("report")}
          </MenuItem>
          <MenuItem
            destructive
            onSelect={() => {
              if (window.confirm(t("blockConfirm", { name }))) run(() => blockAction(userId), t("blocked", { name }));
            }}
            icon={<Ban className="size-4" aria-hidden />}
          >
            {t("block")}
          </MenuItem>
        </MenuContent>
      </Menu>
      <ReportSheet open={reporting} onOpenChange={setReporting} targetType="profile" targetId={userId} />
    </div>
  );
}
