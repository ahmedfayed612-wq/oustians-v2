import { desc, eq, ilike, or, sql } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { db, schema } from "@/db";
import { requireAdmin } from "@/server/viewer";
import { signMany } from "@/server/storage";
import { MemberRow } from "@/components/admin/member-row";
import { EmptyState } from "@/components/ui/misc";

export default async function MembersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const admin = await requireAdmin();
  const t = await getTranslations("admin.members");
  const q = (await searchParams).q?.trim() ?? "";
  const like = `%${q.replace(/[%_]/g, "")}%`;
  const rows = await db
    .select({ p: schema.profiles, email: schema.authUsers.email })
    .from(schema.profiles)
    .innerJoin(schema.authUsers, eq(schema.authUsers.id, schema.profiles.userId))
    .where(
      q
        ? or(ilike(schema.profiles.displayName, like), ilike(schema.profiles.handle, like), ilike(schema.authUsers.email, like))
        : sql`true`,
    )
    .orderBy(desc(schema.profiles.createdAt))
    .limit(50);
  const sign = await signMany(rows.map((r) => r.p.avatarKey));
  return (
    <section>
      <form className="mb-4" role="search">
        <label htmlFor="member-q" className="sr-only">
          {t("search")}
        </label>
        <input
          id="member-q"
          name="q"
          defaultValue={q}
          placeholder={t("search")}
          className="h-11 w-full rounded-md border border-input bg-card px-3.5 outline-none focus:border-primary"
        />
      </form>
      {!rows.length ? (
        <EmptyState title={t("empty")} />
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {rows.map(({ p, email }) => (
            <MemberRow
              key={p.userId}
              self={p.userId === admin.user.id}
              m={{
                userId: p.userId,
                name: p.displayName ?? "",
                handle: p.handle ?? "",
                email,
                status: p.status,
                avatarUrl: sign(p.avatarKey),
                isAdmin: p.isAdmin,
                isVerifiedOrganizer: p.isVerifiedOrganizer,
                canCreateOfficialEvents: p.canCreateOfficialEvents,
                accountType: p.accountType,
                roleVerified: p.roleVerified,
              }}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
