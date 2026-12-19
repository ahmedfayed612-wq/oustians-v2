"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Check, Crown, Ellipsis, UserMinus, UserPlus } from "lucide-react";
import {
  archiveGroupAction,
  inviteToGroupAction,
  leaveGroupAction,
  removeFromGroupAction,
  respondGroupAction,
  transferGroupAction,
} from "@/actions/groups";
import type { AuthorDTO } from "@/server/feed";
import { Button } from "@/components/ui/button";
import { Sheet, Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/dialog";
import { Avatar } from "@/components/ui/misc";
import { toast } from "@/components/ui/toast";
import { useErrorText } from "@/components/auth/use-error-text";
import { cn } from "@/lib/utils";

function useRun() {
  const router = useRouter();
  const errorText = useErrorText();
  const [pending, start] = useTransition();
  const go = (fn: () => Promise<{ ok: boolean; error?: string }>, done?: string, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) return toast.error(errorText((r as { error: string }).error) ?? "");
      if (done) toast.success(done);
      after?.();
      router.refresh();
    });
  return { pending, go };
}

export function GroupInviteButtons({ groupId }: { groupId: string }) {
  const t = useTranslations("groups");
  const { pending, go } = useRun();
  return (
    <div className="flex gap-2">
      <Button size="sm" loading={pending} onClick={() => go(() => respondGroupAction({ groupId, accept: true }), t("joined"))}>
        <Check className="size-4" aria-hidden />
        {t("accept")}
      </Button>
      <Button size="sm" variant="outline" disabled={pending} onClick={() => go(() => respondGroupAction({ groupId, accept: false }))}>
        {t("decline")}
      </Button>
    </div>
  );
}

export function InvitePicker({ groupId, candidates, room }: { groupId: string; candidates: AuthorDTO[]; room: number }) {
  const t = useTranslations("groups");
  const { pending, go } = useRun();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const shown = candidates.filter((c) => !q || c.name.toLowerCase().includes(q.toLowerCase()) || c.handle.includes(q.toLowerCase()));
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)} disabled={room <= 0}>
        <UserPlus className="size-4" aria-hidden />
        {room > 0 ? t("invite") : t("full")}
      </Button>
      <Sheet open={open} onOpenChange={setOpen} title={t("inviteTitle")} description={t("inviteBody", { count: room })}>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("searchConnections")}
          aria-label={t("searchConnections")}
          className="mb-3 h-11 w-full rounded-md border border-input bg-background px-3 outline-none focus:border-primary"
        />
        {candidates.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">{t("noCandidates")}</p>
        ) : (
          <ul className="flex max-h-[50dvh] flex-col overflow-y-auto">
            {shown.map((c) => {
              const on = picked.includes(c.id);
              const disabled = !on && picked.length >= room;
              return (
                <li key={c.id}>
                  <label className={cn("flex cursor-pointer items-center gap-3 rounded-md px-2 py-2.5 hover:bg-secondary", disabled && "cursor-not-allowed opacity-50")}>
                    <input
                      type="checkbox"
                      checked={on}
                      disabled={disabled}
                      onChange={() => setPicked((p) => (on ? p.filter((x) => x !== c.id) : [...p, c.id]))}
                      className="size-4 accent-[var(--primary)]"
                    />
                    <Avatar src={c.avatarUrl} name={c.name} size={36} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{c.name}</span>
                      <bdi className="bidi-isolate block truncate text-xs text-muted-foreground">@{c.handle}</bdi>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
        <div className="sticky bottom-0 mt-3 bg-card pt-2">
          <Button
            size="lg"
            className="w-full"
            disabled={!picked.length}
            loading={pending}
            onClick={() =>
              go(() => inviteToGroupAction({ groupId, userIds: picked }), t("invitesSent", { count: picked.length }), () => {
                setOpen(false);
                setPicked([]);
              })
            }
          >
            {t("sendInvites", { count: picked.length })}
          </Button>
        </div>
      </Sheet>
    </>
  );
}

export function MemberMenu({ groupId, userId, name, active }: { groupId: string; userId: string; name: string; active: boolean }) {
  const t = useTranslations("groups");
  const { go } = useRun();
  return (
    <Menu>
      <MenuTrigger className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-secondary" aria-label={t("memberOptions", { name })}>
        <Ellipsis className="size-5" aria-hidden />
      </MenuTrigger>
      <MenuContent>
        {active && (
          <MenuItem
            onSelect={() => window.confirm(t("transferConfirm", { name })) && go(() => transferGroupAction({ groupId, userId }), t("transferred", { name }))}
            icon={<Crown className="size-4" aria-hidden />}
          >
            {t("makeOwner")}
          </MenuItem>
        )}
        <MenuItem destructive onSelect={() => go(() => removeFromGroupAction({ groupId, userId }), active ? t("removed", { name }) : t("inviteCancelled"))} icon={<UserMinus className="size-4" aria-hidden />}>
          {active ? t("remove") : t("cancelInvite")}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

export function GroupFooter({ groupId, owner, archived }: { groupId: string; owner: boolean; archived: boolean }) {
  const t = useTranslations("groups");
  const router = useRouter();
  const { pending, go } = useRun();
  if (archived) return null;
  return owner ? (
    <Button variant="ghost" className="text-destructive" disabled={pending} onClick={() => window.confirm(t("archiveConfirm")) && go(() => archiveGroupAction(groupId), t("archived"))}>
      {t("archive")}
    </Button>
  ) : (
    <Button
      variant="ghost"
      className="text-destructive"
      disabled={pending}
      onClick={() => window.confirm(t("leaveConfirm")) && go(() => leaveGroupAction(groupId), t("left"), () => router.push("/groups"))}
    >
      {t("leave")}
    </Button>
  );
}
