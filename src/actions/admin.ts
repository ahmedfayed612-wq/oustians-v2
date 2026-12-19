"use server";

import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { adminOrThrow } from "@/server/viewer";
import { fail, run } from "@/server/action";
import { audit } from "@/server/audit";
import { notify } from "@/server/notify";

const uuid = z.string().uuid();

// ---------------------------------------------------------------------------
// Approval queue
// ---------------------------------------------------------------------------
export async function decideApprovalAction(input: { userId: string; decision: "approve" | "reject"; reason?: string }) {
  return run(
    z.object({
      userId: uuid,
      decision: z.enum(["approve", "reject"]),
      reason: z.string().trim().max(500).optional(),
    }),
    input,
    async ({ userId, decision, reason }) => {
      const admin = await adminOrThrow();
      if (decision === "reject" && !reason) fail("reason_required");
      await db.transaction(async (tx) => {
        const [p] = await tx
          .select({ status: schema.profiles.status })
          .from(schema.profiles)
          .where(eq(schema.profiles.userId, userId))
          .for("update");
        if (!p) fail("not_found");
        if (p.status !== "pending") fail("not_editable");
        await tx
          .update(schema.profiles)
          .set(
            decision === "approve"
              ? { status: "approved", approvedAt: new Date(), rejectionReason: null }
              : { status: "rejected", rejectionReason: reason ?? null },
          )
          .where(eq(schema.profiles.userId, userId));
        await tx.insert(schema.approvalEvents).values({
          userId,
          actorId: admin.user.id,
          decision: decision === "approve" ? "approved" : "rejected",
          reason: reason ?? null,
        });
        await audit(
          {
            actorId: admin.user.id,
            action: decision === "approve" ? "approval.approve" : "approval.reject",
            targetType: "profile",
            targetId: userId,
            reason,
          },
          tx,
        );
        await notify({ userId, actorId: admin.user.id, kind: decision === "approve" ? "account_approved" : "account_rejected" }, tx);
      });
      revalidatePath("/admin");
      return null;
    },
  );
}

// ---------------------------------------------------------------------------
// Roles and badges (server-controlled permissions)
// ---------------------------------------------------------------------------
const roleFields = ["isAdmin", "isVerifiedOrganizer", "canCreateOfficialEvents"] as const;

export async function setRoleAction(input: { userId: string; field: (typeof roleFields)[number]; value: boolean; reason: string }) {
  return run(
    z.object({
      userId: uuid,
      field: z.enum(roleFields),
      value: z.boolean(),
      reason: z.string().trim().min(3, "reason_required").max(300),
    }),
    input,
    async ({ userId, field, value, reason }) => {
      const admin = await adminOrThrow();
      if (userId === admin.user.id && field === "isAdmin" && !value) fail("forbidden"); // cannot demote yourself
      await db.transaction(async (tx) => {
        const res = await tx
          .update(schema.profiles)
          .set({ [field]: value })
          .where(eq(schema.profiles.userId, userId))
          .returning({ id: schema.profiles.userId });
        if (!res.length) fail("not_found");
        await audit(
          { actorId: admin.user.id, action: `role.${field}.${value ? "grant" : "revoke"}`, targetType: "profile", targetId: userId, reason },
          tx,
        );
      });
      revalidatePath("/admin/members");
      return null;
    },
  );
}

// ---------------------------------------------------------------------------
// Moderation
// ---------------------------------------------------------------------------
const targetTable = {
  post: schema.posts,
  comment: schema.comments,
  event: schema.events,
  story: schema.stories,
} as const;

export async function moderateAction(input: {
  reportId?: string;
  targetType: (typeof schema.reportTarget.enumValues)[number];
  targetId: string;
  subjectUserId?: string | null;
  action: (typeof schema.moderationAction.enumValues)[number];
  reason: string;
  suspendDays?: number;
}) {
  return run(
    z.object({
      reportId: uuid.optional(),
      targetType: z.enum(schema.reportTarget.enumValues),
      targetId: uuid,
      subjectUserId: uuid.nullish(),
      action: z.enum(schema.moderationAction.enumValues),
      reason: z.string().trim().min(3, "reason_required").max(500),
      suspendDays: z.number().int().min(1).max(365).optional(),
    }),
    input,
    async (d) => {
      const admin = await adminOrThrow();
      await db.transaction(async (tx) => {
        const now = new Date();
        if ((d.action === "hide" || d.action === "remove" || d.action === "restore") && d.targetType in targetTable) {
          const t = targetTable[d.targetType as keyof typeof targetTable];
          await tx
            .update(t)
            .set({ hiddenAt: d.action === "restore" ? null : now })
            .where(eq(t.id, d.targetId));
        }
        if (d.action === "suspend" || d.action === "remove") {
          if (!d.subjectUserId) fail("not_found");
          const until = d.action === "suspend" && d.suspendDays ? new Date(Date.now() + d.suspendDays * 86400000) : null;
          await tx
            .update(schema.profiles)
            .set({ status: "suspended", suspendedUntil: until })
            .where(eq(schema.profiles.userId, d.subjectUserId));
        }
        if (d.action === "warn" && d.subjectUserId) {
          await notify({ userId: d.subjectUserId, kind: "moderation_warning", data: { reason: d.reason } }, tx);
        }
        await tx.insert(schema.moderationActions).values({
          moderatorId: admin.user.id,
          action: d.action,
          targetType: d.targetType,
          targetId: d.targetId,
          subjectUserId: d.subjectUserId ?? null,
          reason: d.reason,
          reportId: d.reportId ?? null,
        });
        // Resolve every open report on the same target together.
        await tx
          .update(schema.reports)
          .set({
            status: d.action === "dismiss" ? "dismissed" : "actioned",
            resolvedBy: admin.user.id,
            resolvedAt: now,
            resolutionNote: d.reason,
          })
          .where(
            and(
              eq(schema.reports.targetType, d.targetType),
              eq(schema.reports.targetId, d.targetId),
              eq(schema.reports.status, "open"),
            ),
          );
        await audit(
          {
            actorId: admin.user.id,
            action: `moderation.${d.action}`,
            targetType: d.targetType,
            targetId: d.targetId,
            reason: d.reason,
            metadata: { subjectUserId: d.subjectUserId ?? null, suspendDays: d.suspendDays ?? null },
          },
          tx,
        );
      });
      revalidatePath("/admin");
      return null;
    },
  );
}

export async function liftSuspensionAction(input: { userId: string; reason: string }) {
  return run(z.object({ userId: uuid, reason: z.string().trim().min(3, "reason_required").max(300) }), input, async (d) => {
    const admin = await adminOrThrow();
    await db.transaction(async (tx) => {
      await tx
        .update(schema.profiles)
        .set({ status: "approved", suspendedUntil: null })
        .where(and(eq(schema.profiles.userId, d.userId), eq(schema.profiles.status, "suspended")));
      await audit({ actorId: admin.user.id, action: "moderation.lift_suspension", targetType: "profile", targetId: d.userId, reason: d.reason }, tx);
    });
    revalidatePath("/admin/members");
    return null;
  });
}

export async function decideAppealAction(input: { actionId: string; decision: "upheld" | "overturned"; note: string }) {
  return run(
    z.object({ actionId: uuid, decision: z.enum(["upheld", "overturned"]), note: z.string().trim().min(3, "reason_required").max(500) }),
    input,
    async (d) => {
      const admin = await adminOrThrow();
      await db.transaction(async (tx) => {
        const [a] = await tx.select().from(schema.moderationActions).where(eq(schema.moderationActions.id, d.actionId)).for("update");
        if (!a || !a.appealedAt || a.appealDecision) fail("not_editable");
        await tx
          .update(schema.moderationActions)
          .set({ appealDecision: `${d.decision}: ${d.note}` })
          .where(eq(schema.moderationActions.id, d.actionId));
        if (d.decision === "overturned") {
          if (a.targetType in targetTable) {
            const t = targetTable[a.targetType as keyof typeof targetTable];
            await tx.update(t).set({ hiddenAt: null }).where(eq(t.id, a.targetId));
          }
          if (a.subjectUserId && (a.action === "suspend" || a.action === "remove")) {
            await tx
              .update(schema.profiles)
              .set({ status: "approved", suspendedUntil: null })
              .where(eq(schema.profiles.userId, a.subjectUserId));
          }
        }
        await audit({ actorId: admin.user.id, action: `appeal.${d.decision}`, targetType: "moderation_action", targetId: d.actionId, reason: d.note }, tx);
      });
      revalidatePath("/admin/reports");
      return null;
    },
  );
}

/** Count used by the admin nav. */
export async function adminCounts() {
  await adminOrThrow();
  const [r] = await db.execute<{ pending: number; reports: number; appeals: number }>(sql`
    select
      (select count(*)::int from profiles where status = 'pending') as pending,
      (select count(*)::int from reports where status = 'open') as reports,
      (select count(*)::int from moderation_actions where appealed_at is not null and appeal_decision is null) as appeals
  `).then((x) => x.rows);
  return r;
}
