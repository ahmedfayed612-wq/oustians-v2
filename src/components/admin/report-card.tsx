"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { motion } from "motion/react";
import { decideAppealAction, moderateAction } from "@/actions/admin";
import { useErrorText } from "@/components/auth/use-error-text";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";

type R = {
  reportId: string;
  targetType: "post" | "comment" | "message" | "profile" | "event" | "story";
  targetId: string;
  count: number;
  reasons: string[];
  details: string[];
  preview: string;
  /** What a post said before it was edited, newest first. */
  earlier: string[];
  ownerId: string | null;
  ownerName: string | null;
  hidden: boolean;
  firstAt: string;
};

type Act = "dismiss" | "hide" | "warn" | "suspend";

export function ReportCard({ r }: { r: R }) {
  const t = useTranslations("admin.reports");
  const tr = useTranslations("report.reasons");
  const f = useFormatter();
  const now = useNow({ updateInterval: 60000 });
  const errorText = useErrorText();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [choice, setChoice] = useState<Act | null>(null);
  const [reason, setReason] = useState("");
  const [days, setDays] = useState(7);
  const canHide = ["post", "comment", "event", "story"].includes(r.targetType);

  const submit = () =>
    start(async () => {
      if (!choice) return;
      const res = await moderateAction({
        reportId: r.reportId,
        targetType: r.targetType,
        targetId: r.targetId,
        subjectUserId: r.ownerId,
        action: choice,
        reason,
        suspendDays: choice === "suspend" ? days : undefined,
      });
      if (!res.ok) return toast.error(errorText(res.error) ?? "");
      toast.success(t("done"));
      router.refresh();
    });

  return (
    <motion.li layout className="rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-full bg-secondary px-2.5 py-0.5 font-medium">{t(`type.${r.targetType}`)}</span>
        <span className={r.count > 2 ? "font-semibold text-destructive" : "text-muted-foreground"}>
          {t("reportCount", { count: r.count })}
        </span>
        <span className="text-muted-foreground">{f.relativeTime(new Date(Math.min(new Date(r.firstAt).getTime(), now.getTime())), now)}</span>
        {r.hidden && <span className="rounded-full bg-gold-surface px-2.5 py-0.5 text-gold-foreground">{t("alreadyHidden")}</span>}
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        {t("by", { name: r.ownerName ?? "?" })} · {r.reasons.map((x) => (tr.has(x) ? tr(x) : x)).join("، ")}
      </p>
      {r.preview && <blockquote dir="auto" className="mt-3 line-clamp-6 whitespace-pre-line rounded-md bg-secondary p-3 text-sm">{r.preview}</blockquote>}
      {r.earlier.length > 0 && (
        <details className="mt-2 text-sm">
          <summary className="cursor-pointer font-medium text-primary">{t("beforeEdits", { count: r.earlier.length })}</summary>
          {r.earlier.map((b, i) => (
            <blockquote key={i} dir="auto" className="mt-2 whitespace-pre-line rounded-md border border-border p-3">
              {b}
            </blockquote>
          ))}
        </details>
      )}
      {r.details.length > 0 && (
        <ul className="mt-2 list-inside list-disc text-sm text-muted-foreground">
          {r.details.slice(0, 3).map((d, i) => (
            <li key={i}>{d}</li>
          ))}
        </ul>
      )}
      <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label={t("chooseAction")}>
        {(["dismiss", ...(canHide ? ["hide"] : []), "warn", "suspend"] as Act[]).map((a) => (
          <button
            key={a}
            type="button"
            role="radio"
            aria-checked={choice === a}
            onClick={() => setChoice(a)}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${choice === a ? "border-primary bg-secondary text-primary" : "border-border hover:bg-secondary"}`}
          >
            {t(`action.${a}`)}
          </button>
        ))}
      </div>
      {choice && (
        <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="mt-3 flex flex-col gap-2">
          {choice === "suspend" && (
            <label className="flex items-center gap-2 text-sm">
              {t("days")}
              <input
                type="number"
                min={1}
                max={365}
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                className="h-9 w-20 rounded-md border border-input bg-background px-2"
              />
            </label>
          )}
          <label className="text-sm font-medium" htmlFor={`mod-${r.targetId}`}>
            {t("reason")}
          </label>
          <textarea
            id={`mod-${r.targetId}`}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={2}
            className="rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
          />
          <div className="flex justify-end">
            <Button loading={pending} disabled={reason.trim().length < 3} onClick={submit} variant={choice === "dismiss" ? "outline" : "primary"}>
              {t(`confirm.${choice}`)}
            </Button>
          </div>
        </motion.div>
      )}
    </motion.li>
  );
}

export function AppealCard({ appeal }: { appeal: { id: string; action: string; reason: string; appeal: string; name: string } }) {
  const t = useTranslations("admin.reports");
  const errorText = useErrorText();
  const router = useRouter();
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const decide = (decision: "upheld" | "overturned") =>
    start(async () => {
      const res = await decideAppealAction({ actionId: appeal.id, decision, note });
      if (!res.ok) return toast.error(errorText(res.error) ?? "");
      router.refresh();
    });
  return (
    <li className="rounded-lg border border-gold/40 bg-card p-4">
      <p className="text-sm text-muted-foreground">{t("appealFrom", { name: appeal.name, action: t(`action.${appeal.action}`) })}</p>
      <p className="mt-1 text-sm">{t("originalReason", { reason: appeal.reason })}</p>
      <blockquote className="mt-3 rounded-md bg-secondary p-3 text-sm">{appeal.appeal}</blockquote>
      <label htmlFor={`ap-${appeal.id}`} className="mt-3 block text-sm font-medium">
        {t("reason")}
      </label>
      <textarea
        id={`ap-${appeal.id}`}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={2}
        className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
      />
      <div className="mt-3 flex justify-end gap-2">
        <Button variant="outline" loading={pending} disabled={note.trim().length < 3} onClick={() => decide("upheld")}>
          {t("uphold")}
        </Button>
        <Button loading={pending} disabled={note.trim().length < 3} onClick={() => decide("overturned")}>
          {t("overturn")}
        </Button>
      </div>
    </li>
  );
}
