/**
 * Bootstrap or change admin access from the command line.
 *   npm run admin -- grant someone@example.com   # approve + make admin
 *   npm run admin -- revoke someone@example.com
 * Writes an audit_log row for every change.
 */
import { config } from "dotenv";
config({ path: ".env.local" });

async function main() {
  const [cmd, emailArg] = process.argv.slice(2);
  if (!["grant", "revoke"].includes(cmd ?? "") || !emailArg) {
    console.error("Usage: npm run admin -- grant|revoke <email>");
    process.exit(1);
  }
  const { db, schema } = await import("../src/db");
  const { eq, sql } = await import("drizzle-orm");
  const email = emailArg.toLowerCase();
  const [u] = await db.select({ id: schema.authUsers.id }).from(schema.authUsers).where(sql`lower(${schema.authUsers.email}) = ${email}`);
  if (!u) throw new Error(`No account for ${email}. Sign up first.`);
  const [p] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, u.id));
  if (!p) throw new Error(`${email} has no profile yet. Sign in once, then run this again.`);
  const grant = cmd === "grant";
  await db.transaction(async (tx) => {
    await tx
      .update(schema.profiles)
      .set(
        grant
          ? { isAdmin: true, ...(p.status === "pending" || p.status === "profile_incomplete" ? { status: "approved" as const, approvedAt: new Date() } : {}) }
          : { isAdmin: false },
      )
      .where(eq(schema.profiles.userId, u.id));
    await tx.insert(schema.auditLog).values({
      actorId: null,
      action: grant ? "role.admin_granted_cli" : "role.admin_revoked_cli",
      targetType: "profile",
      targetId: u.id,
      reason: "command line bootstrap",
    });
  });
  console.log(`${grant ? "Granted" : "Revoked"} admin for ${email}`);
  process.exit(0);
}
main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
