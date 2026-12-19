import { desc, eq } from "drizzle-orm";
import { getFormatter, getTranslations } from "next-intl/server";
import { db, schema } from "@/db";
import { requireAdmin } from "@/server/viewer";
import { EmptyState } from "@/components/ui/misc";

export default async function AuditPage() {
  await requireAdmin();
  const t = await getTranslations("admin.audit");
  const f = await getFormatter();
  const rows = await db
    .select({ a: schema.auditLog, actor: schema.profiles.displayName })
    .from(schema.auditLog)
    .leftJoin(schema.profiles, eq(schema.profiles.userId, schema.auditLog.actorId))
    .orderBy(desc(schema.auditLog.createdAt))
    .limit(200);
  if (!rows.length) return <EmptyState title={t("empty")} />;
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-card">
      <table className="w-full text-sm">
        <caption className="sr-only">{t("caption")}</caption>
        <thead className="bg-secondary text-start text-muted-foreground">
          <tr>
            <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("when")}</th>
            <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("who")}</th>
            <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("action")}</th>
            <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("reason")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map(({ a, actor }) => (
            <tr key={a.id}>
              <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">{f.dateTime(a.createdAt, "long")}</td>
              <td className="px-4 py-2.5">{actor ?? t("system")}</td>
              <td className="px-4 py-2.5">
                <code className="bidi-isolate rounded bg-secondary px-1.5 py-0.5 text-xs">{a.action}</code>
              </td>
              <td className="px-4 py-2.5 text-muted-foreground">{a.reason ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
