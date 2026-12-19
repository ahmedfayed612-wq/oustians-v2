"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useNow, useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { Check, Clock, UserCheck, UserPlus } from "lucide-react";
import { removeConnectionAction, requestConnectionAction, respondConnectionAction } from "@/actions/social";
import { useErrorText } from "@/components/auth/use-error-text";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";

export type ConnState = "none" | "connected" | "outgoing" | "incoming" | "declined_by_them" | "declined_by_me";

/** One control for every connection state, with optimistic changes and undo where it makes sense. */
export function ConnectButton({
  userId,
  initial,
  retryAt,
  size = "md",
  full,
}: {
  userId: string;
  initial: ConnState;
  retryAt?: string | null;
  size?: "sm" | "md";
  full?: boolean;
}) {
  const t = useTranslations("people");
  const errorText = useErrorText();
  const router = useRouter();
  const [state, setState] = useState<ConnState>(initial);
  const [pending, start] = useTransition();
  const now = useNow({ updateInterval: 3600000 });

  const act = (optimistic: ConnState, fn: () => Promise<{ ok: boolean; error?: string }>, done?: string) => {
    const prev = state;
    setState(optimistic);
    start(async () => {
      const res = await fn();
      if (!res.ok) {
        setState(prev);
        toast.error(errorText((res as { error: string }).error) ?? "");
        return;
      }
      if (done) toast.success(done);
      router.refresh();
    });
  };

  const cls = full ? "w-full" : "";
  const days = retryAt ? Math.max(1, Math.ceil((new Date(retryAt).getTime() - now.getTime()) / 86400000)) : 0;

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span key={state} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.94 }} className={full ? "block" : "inline-flex gap-2"}>
        {state === "none" && (
          <Button size={size} className={cls} loading={pending} onClick={() => act("outgoing", () => requestConnectionAction(userId))}>
            <UserPlus className="size-4" aria-hidden />
            {t("connect")}
          </Button>
        )}
        {state === "declined_by_me" && (
          <Button size={size} variant="outline" className={cls} loading={pending} onClick={() => act("outgoing", () => requestConnectionAction(userId))}>
            <UserPlus className="size-4" aria-hidden />
            {t("connect")}
          </Button>
        )}
        {state === "declined_by_them" && (
          <Button size={size} variant="secondary" className={cls} disabled>
            <Clock className="size-4" aria-hidden />
            {t("retryIn", { days })}
          </Button>
        )}
        {state === "outgoing" && (
          <Button size={size} variant="secondary" className={cls} loading={pending} onClick={() => act("none", () => removeConnectionAction(userId), t("withdrawn"))}>
            <Clock className="size-4" aria-hidden />
            {t("requested")}
          </Button>
        )}
        {state === "incoming" && (
          <span className={full ? "flex gap-2" : "inline-flex gap-2"}>
            <Button size={size} className={full ? "flex-1" : ""} loading={pending} onClick={() => act("connected", () => respondConnectionAction({ userId, accept: true }), t("nowConnected"))}>
              <Check className="size-4" aria-hidden />
              {t("accept")}
            </Button>
            <Button size={size} variant="outline" className={full ? "flex-1" : ""} disabled={pending} onClick={() => act("declined_by_me", () => respondConnectionAction({ userId, accept: false }))}>
              {t("decline")}
            </Button>
          </span>
        )}
        {state === "connected" && (
          <Button
            size={size}
            variant="secondary"
            className={cls}
            loading={pending}
            onClick={() => {
              if (window.confirm(t("removeConfirm"))) act("none", () => removeConnectionAction(userId), t("removed"));
            }}
          >
            <UserCheck className="size-4" aria-hidden />
            {t("connected")}
          </Button>
        )}
      </motion.span>
    </AnimatePresence>
  );
}
