"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { Check, X } from "lucide-react";
import { decideApprovalAction } from "@/actions/admin";
import { useErrorText } from "@/components/auth/use-error-text";
import { Avatar, RoleBadge } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";

type Item = {
  userId: string;
  name: string;
  handle: string;
  email: string;
  accountType: "student" | "faculty" | "staff";
  faculty: string;
  graduationYear: number | null;
  bio: string | null;
  avatarUrl: string | null;
  submittedAt: string | null;
  resubmissions: number;
  history: { reason: string; at: string }[];
};

const PRESETS = ["name", "photo", "faculty", "notOust"] as const;

export function ApprovalCard({ item }: { item: Item }) {
  const t = useTranslations("admin.approvals");
  const tf = useTranslations("profileForm.type");
  const f = useFormatter();
  const now = useNow({ updateInterval: 60000 });
  const errorText = useErrorText();
  const router = useRouter();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [done, setDone] = useState<null | "approve" | "reject">(null);
  const [pending, start] = useTransition();

  const decide = (decision: "approve" | "reject") =>
    start(async () => {
      const res = await decideApprovalAction({ userId: item.userId, decision, reason: reason || undefined });
      if (!res.ok) return toast.error(errorText(res.error) ?? "");
      setDone(decision);
      toast.success(decision === "approve" ? t("approved", { name: item.name }) : t("rejected", { name: item.name }));
      setTimeout(() => router.refresh(), 450);
    });

  return (
    <AnimatePresence>
      {!done && (
        <motion.li
          layout
          exit={{ opacity: 0, x: done === "reject" ? -40 : 40, transition: { duration: 0.3 } }}
          className="rounded-lg border border-border bg-card p-4 md:p-5"
        >
          <div className="flex gap-4">
            <Avatar src={item.avatarUrl} name={item.name} size={56} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold">{item.name}</h3>
                <span className="bidi-isolate text-sm text-muted-foreground">@{item.handle}</span>
                {item.accountType !== "student" && <RoleBadge kind={item.accountType === "faculty" ? "faculty" : "staff"} />}
              </div>
              <p className="bidi-isolate mt-0.5 text-start text-sm text-muted-foreground">{item.email}</p>
              <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-4">
                <div>
                  <dt className="text-muted-foreground">{t("type")}</dt>
                  <dd>{tf(item.accountType)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">{t("faculty")}</dt>
                  <dd>{item.faculty}</dd>
                </div>
                {item.graduationYear && (
                  <div>
                    <dt className="text-muted-foreground">{t("year")}</dt>
                    <dd className="tabular-nums">{f.number(item.graduationYear, { useGrouping: false })}</dd>
                  </div>
                )}
                {item.submittedAt && (
                  <div>
                    <dt className="text-muted-foreground">{t("submitted")}</dt>
                    <dd>{f.relativeTime(new Date(Math.min(new Date(item.submittedAt).getTime(), now.getTime())), now)}</dd>
                  </div>
                )}
              </dl>
              {item.bio && <p className="mt-3 text-sm">{item.bio}</p>}
              {item.resubmissions > 0 && (
                <div className="mt-3 rounded-md bg-gold-surface p-3 text-sm text-gold-foreground">
                  <p className="font-medium">{t("resubmitted", { count: item.resubmissions })}</p>
                  {item.history[0] && <p className="mt-1">{t("lastReason", { reason: item.history[0].reason })}</p>}
                </div>
              )}
            </div>
          </div>

          <AnimatePresence initial={false}>
            {rejecting && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4">
                  <p className="text-sm font-medium">{t("reasonTitle")}</p>
                  <div className="flex flex-wrap gap-2">
                    {PRESETS.map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setReason(t(`preset.${k}`))}
                        className="rounded-full border border-border px-3 py-1.5 text-sm hover:bg-secondary"
                      >
                        {t(`preset.${k}`)}
                      </button>
                    ))}
                  </div>
                  <label className="sr-only" htmlFor={`reason-${item.userId}`}>
                    {t("reasonTitle")}
                  </label>
                  <textarea
                    id={`reason-${item.userId}`}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    rows={2}
                    maxLength={500}
                    placeholder={t("reasonPlaceholder")}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                  <p className="text-xs text-muted-foreground">{t("reasonShown")}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mt-4 flex flex-wrap justify-end gap-2">
            {rejecting ? (
              <>
                <Button variant="ghost" onClick={() => setRejecting(false)}>
                  {t("cancel")}
                </Button>
                <Button variant="destructive" loading={pending} disabled={!reason.trim()} onClick={() => decide("reject")}>
                  <X className="size-4" aria-hidden />
                  {t("confirmReject")}
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" onClick={() => setRejecting(true)}>
                  {t("reject")}
                </Button>
                <Button loading={pending} onClick={() => decide("approve")}>
                  <Check className="size-4" aria-hidden />
                  {t("approve")}
                </Button>
              </>
            )}
          </div>
        </motion.li>
      )}
    </AnimatePresence>
  );
}
