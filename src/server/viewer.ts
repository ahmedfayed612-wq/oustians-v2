import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { auth } from "@/lib/auth/server";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
};

export type Profile = typeof schema.profiles.$inferSelect;
export type Campus = typeof schema.campuses.$inferSelect;
export type Viewer = { user: SessionUser; profile: Profile; campus: Campus };

/** Who is signed in, from the Neon Auth session cookie. Never from the client. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const { data } = await auth.getSession();
  const u = data?.user;
  if (!u) return null;
  return { id: u.id, email: u.email, name: u.name ?? "", emailVerified: Boolean(u.emailVerified) };
});

const getLaunchCampus = cache(async (): Promise<Campus> => {
  const [campus] = await db.select().from(schema.campuses).where(eq(schema.campuses.slug, "oust")).limit(1);
  if (!campus) throw new Error("Launch campus is missing. Run the migrations.");
  return campus;
});

/** Session user plus their profile row, creating the row on first visit. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const user = await getSessionUser();
  if (!user) return null;
  const campus = await getLaunchCampus();
  let [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, user.id)).limit(1);
  if (!profile) {
    [profile] = await db
      .insert(schema.profiles)
      .values({ userId: user.id, campusId: campus.id, displayName: user.name || null })
      .onConflictDoNothing()
      .returning();
    if (!profile) {
      [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, user.id)).limit(1);
    }
  }
  return { user, profile, campus };
});

/** The path a viewer belongs on, given where they are in sign-up and approval. */
export function gatePathFor(v: Viewer | null): string | null {
  if (!v) return "/auth/sign-in";
  if (!v.user.emailVerified) return "/auth/verify-email";
  const p = v.profile;
  if (p.deletionRequestedAt) return "/onboarding/deletion";
  if (p.status === "suspended" && (!p.suspendedUntil || p.suspendedUntil > new Date())) return "/onboarding/suspended";
  if (p.status === "profile_incomplete") return "/onboarding/profile";
  if (p.status === "pending") return "/onboarding/pending";
  if (p.status === "rejected") return "/onboarding/rejected";
  return null;
}

/** For pages inside the app: approved members only. */
export async function requireMember(): Promise<Viewer> {
  const v = await getViewer();
  const gate = gatePathFor(v);
  if (gate || !v) redirect(gate ?? "/auth/sign-in");
  return v;
}

export async function requireAdmin(): Promise<Viewer> {
  const v = await requireMember();
  if (!v.profile.isAdmin) redirect("/");
  return v;
}

// ---------------------------------------------------------------------------
// For server actions: return a typed failure instead of redirecting.
// ---------------------------------------------------------------------------
export class ActionError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

export async function memberOrThrow(): Promise<Viewer> {
  const v = await getViewer();
  if (!v) throw new ActionError("unauthenticated");
  if (gatePathFor(v)) throw new ActionError("not_approved");
  return v;
}

export async function adminOrThrow(): Promise<Viewer> {
  const v = await memberOrThrow();
  if (!v.profile.isAdmin) throw new ActionError("forbidden");
  return v;
}
