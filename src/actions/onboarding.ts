"use server";

import { revalidatePath } from "next/cache";
import { and, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { getViewer } from "@/server/viewer";
import { fail, run } from "@/server/action";
import { storeImage } from "@/server/storage";
import { audit } from "@/server/audit";
import { limit } from "@/server/limit";

const handle = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,20}$/, "handle_format");

const profileSchema = z.object({
  displayName: z.string().trim().min(2, "name_short").max(60, "name_long"),
  handle,
  accountType: z.enum(["student", "faculty", "staff"]),
  faculty: z.string().trim().min(2, "faculty_required").max(80),
  graduationYear: z
    .union([z.literal(""), z.coerce.number().int().min(1990).max(2100)])
    .transform((v) => (v === "" ? null : v)),
  bio: z.string().trim().max(280, "bio_long").default(""),
});

export async function checkHandleAction(value: string) {
  const parsed = handle.safeParse(value);
  if (!parsed.success) return { available: false, reason: "handle_format" as const };
  const v = await getViewer();
  const rows = await db
    .select({ id: schema.profiles.userId })
    .from(schema.profiles)
    .where(
      and(sql`lower(${schema.profiles.handle}) = ${parsed.data}`, v ? ne(schema.profiles.userId, v.user.id) : undefined),
    )
    .limit(1);
  return { available: rows.length === 0, reason: rows.length ? ("handle_taken" as const) : null };
}

/**
 * Saves the profile. The first time, this also lets the person straight into
 * the app: nobody reviews new accounts (DEC-007). Students must give a
 * graduation year. A faculty or staff badge waits for an admin.
 */
export async function submitProfileAction(form: FormData) {
  return run(profileSchema, Object.fromEntries(form), async (data) => {
    const v = await getViewer();
    if (!v) fail("unauthenticated");
    if (!v.user.emailVerified) fail("email_not_verified");
    const p = v.profile;
    if (p.deletionRequestedAt || p.status === "suspended") fail("not_editable");
    const first = p.status !== "approved";
    if ((first ? data.accountType : p.accountType) === "student" && !data.graduationYear) fail("year_required");

    const taken = await checkHandleAction(data.handle);
    if (!taken.available) fail(taken.reason ?? "handle_taken");

    const avatar = form.get("avatar");
    let stored = null;
    if (avatar instanceof File && avatar.size > 0) {
      await limit(v.user.id, "upload");
      stored = await storeImage(avatar, "avatar", v.user.id);
    }

    await db.transaction(async (tx) => {
      await tx
        .update(schema.profiles)
        .set({
          displayName: data.displayName,
          handle: data.handle,
          // Account type drives the verified badge, so it is fixed after sign-up.
          accountType: first ? data.accountType : p.accountType,
          faculty: data.faculty,
          graduationYear: data.graduationYear,
          bio: data.bio || null,
          ...(stored ? { avatarKey: stored.key } : {}),
          ...(first ? { status: "approved" as const, submittedAt: new Date(), approvedAt: new Date() } : {}),
        })
        .where(and(eq(schema.profiles.userId, v.user.id), eq(schema.profiles.status, p.status)));
      if (first) await audit({ actorId: v.user.id, action: "profile.submit", targetType: "profile", targetId: v.user.id }, tx);
    });
    revalidatePath("/", "layout");
    return null;
  });
}

const deletionSchema = z.object({ confirm: z.literal("on", { message: "confirm_required" }) });

/** D-06: request deletion, with a grace period during which it can be cancelled. */
export async function requestDeletionAction(form: FormData) {
  return run(deletionSchema, Object.fromEntries(form), async () => {
    const v = await getViewer();
    if (!v) fail("unauthenticated");
    await db.update(schema.profiles).set({ deletionRequestedAt: new Date() }).where(eq(schema.profiles.userId, v.user.id));
    await audit({ actorId: v.user.id, action: "account.deletion_requested", targetType: "profile", targetId: v.user.id });
    revalidatePath("/", "layout");
    return null;
  });
}

export async function cancelDeletionAction() {
  return run(z.object({}), {}, async () => {
    const v = await getViewer();
    if (!v) fail("unauthenticated");
    await db.update(schema.profiles).set({ deletionRequestedAt: null }).where(eq(schema.profiles.userId, v.user.id));
    await audit({ actorId: v.user.id, action: "account.deletion_cancelled", targetType: "profile", targetId: v.user.id });
    revalidatePath("/", "layout");
    return null;
  });
}
