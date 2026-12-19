import { asc, desc, eq, inArray, sql } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { db, schema } from "@/db";
import { requireAdmin } from "@/server/viewer";
import { signMany } from "@/server/storage";
import { ApprovalCard } from "@/components/admin/approval-card";
import { EmptyState } from "@/components/ui/misc";

export default async function ApprovalsPage() {
  await requireAdmin();
  const t = await getTranslations("admin.approvals");
  const rows = await db
    .select({
      p: schema.profiles,
      email: schema.authUsers.email,
    })
    .from(schema.profiles)
    .innerJoin(schema.authUsers, eq(schema.authUsers.id, schema.profiles.userId))
    .where(eq(schema.profiles.status, "pending"))
    .orderBy(asc(schema.profiles.submittedAt))
    .limit(50);
  const history = rows.length
    ? await db
        .select()
        .from(schema.approvalEvents)
        .where(inArray(schema.approvalEvents.userId, rows.map((r) => r.p.userId)))
        .orderBy(desc(schema.approvalEvents.createdAt))
    : [];
  const sign = await signMany(rows.map((r) => r.p.avatarKey));
  const [{ total }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(schema.profiles)
    .where(eq(schema.profiles.status, "pending"));
  if (!rows.length) return <EmptyState title={t("emptyTitle")} body={t("emptyBody")} />;
  return (
    <section aria-labelledby="queue-h">
      <h2 id="queue-h" className="mb-4 text-sm text-muted-foreground">
        {t("count", { count: total })}
      </h2>
      <ul className="flex flex-col gap-3">
        {rows.map(({ p, email }) => (
          <ApprovalCard
            key={p.userId}
            item={{
              userId: p.userId,
              name: p.displayName ?? "",
              handle: p.handle ?? "",
              email,
              accountType: p.accountType,
              faculty: p.faculty ?? "",
              graduationYear: p.graduationYear,
              bio: p.bio,
              avatarUrl: sign(p.avatarKey),
              submittedAt: p.submittedAt?.toISOString() ?? null,
              resubmissions: p.resubmissionCount,
              history: history
                .filter((h) => h.userId === p.userId && h.decision === "rejected")
                .map((h) => ({ reason: h.reason ?? "", at: h.createdAt.toISOString() })),
            }}
          />
        ))}
      </ul>
    </section>
  );
}
