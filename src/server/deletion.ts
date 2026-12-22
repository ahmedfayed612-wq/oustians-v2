import "server-only";
import { and, asc, eq, lte, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { audit } from "./audit";
import { deleteOwnedObjects } from "./storage";

const G = schema.presentationGroups;
const M = schema.presentationGroupMembers;

/** When a request made at this time or earlier is due, for one campus. */
const due = sql`${schema.profiles.deletionRequestedAt} <= now() - make_interval(days => (${schema.campuses.settings}->>'deletionGraceDays')::int)`;

/** Accounts whose waiting period is over (D-06), oldest request first. */
export async function dueDeletions(max: number) {
  const rows = await db
    .select({ id: schema.profiles.userId })
    .from(schema.profiles)
    .innerJoin(schema.campuses, eq(schema.campuses.id, schema.profiles.campusId))
    .where(due)
    .orderBy(asc(schema.profiles.deletionRequestedAt))
    .limit(max);
  return rows.map((r) => r.id);
}

/**
 * Deletes one account and everything it made. Deleting the auth user removes
 * the rest through foreign keys. Groups it owned pass to the member who joined
 * first, so nobody else loses their work. The audit log keeps only an id.
 */
export async function deleteAccount(userId: string, opts: { requireDue: boolean; actorId?: string | null; reason?: string }): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [p] = await tx
      .select({ email: schema.authUsers.email })
      .from(schema.profiles)
      .innerJoin(schema.authUsers, eq(schema.authUsers.id, schema.profiles.userId))
      .innerJoin(schema.campuses, eq(schema.campuses.id, schema.profiles.campusId))
      .where(and(eq(schema.profiles.userId, userId), opts.requireDue ? due : undefined))
      .for("update", { of: schema.profiles }); // cancelling at this moment waits, then finds nothing
    if (!p) return false;

    const owned = await tx.select({ id: G.id }).from(G).where(eq(G.ownerId, userId)).for("update");
    for (const g of owned) {
      const [next] = await tx
        .select({ id: M.userId })
        .from(M)
        .where(and(eq(M.groupId, g.id), eq(M.status, "active"), ne(M.userId, userId)))
        .orderBy(asc(M.respondedAt))
        .limit(1);
      if (next) await tx.update(G).set({ ownerId: next.id }).where(eq(G.id, g.id));
    }

    await audit({ actorId: opts.actorId ?? null, action: "account.deleted", targetType: "profile", targetId: userId, reason: opts.reason }, tx);
    await tx.delete(schema.loginAttempts).where(eq(schema.loginAttempts.email, p.email.toLowerCase()));
    await tx.delete(schema.authUsers).where(eq(schema.authUsers.id, userId));
    // Last, so a failed file delete rolls everything back and tomorrow's run tries again.
    await deleteOwnedObjects(userId);
    return true;
  });
}

export async function clearOldLimits() {
  await db.delete(schema.rateLimits).where(lte(schema.rateLimits.resetsAt, sql`now()`));
}
