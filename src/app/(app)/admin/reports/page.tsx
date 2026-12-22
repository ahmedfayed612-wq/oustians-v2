import { and, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { db, schema } from "@/db";
import { requireAdmin } from "@/server/viewer";
import { ReportCard, AppealCard } from "@/components/admin/report-card";
import { EmptyState } from "@/components/ui/misc";

async function previews(items: { targetType: string; targetId: string }[]) {
  const by = (type: string) => items.filter((i) => i.targetType === type).map((i) => i.targetId);
  const out = new Map<string, { text: string; ownerId: string | null; ownerName: string | null; hidden: boolean; earlier?: string[] }>();
  const postIds = by("post");
  // Everything the reported post shows: its text, poll choices and photo descriptions, then what it said before edits.
  const extra = new Map<string, string[]>();
  const earlier = new Map<string, string[]>();
  const push = (m: Map<string, string[]>, id: string, line: string) => m.set(id, [...(m.get(id) ?? []), line]);
  if (postIds.length) {
    const [options, photos, edits] = await Promise.all([
      db.select().from(schema.pollOptions).where(inArray(schema.pollOptions.postId, postIds)).orderBy(schema.pollOptions.position),
      db.select().from(schema.postMedia).where(and(inArray(schema.postMedia.postId, postIds), isNotNull(schema.postMedia.alt))).orderBy(schema.postMedia.position),
      db.select().from(schema.postEdits).where(inArray(schema.postEdits.postId, postIds)).orderBy(desc(schema.postEdits.createdAt)),
    ]);
    for (const o of options) push(extra, o.postId, `• ${o.label}`);
    for (const m of photos) push(extra, m.postId, `[${m.alt}]`);
    for (const e of edits) push(earlier, e.postId, e.body);
  }
  if (postIds.length)
    for (const r of await db
      .select({ id: schema.posts.id, text: schema.posts.body, owner: schema.posts.authorId, hidden: schema.posts.hiddenAt, name: schema.profiles.displayName })
      .from(schema.posts)
      .leftJoin(schema.profiles, eq(schema.profiles.userId, schema.posts.authorId))
      .where(inArray(schema.posts.id, postIds)))
      out.set(r.id, { text: [r.text, ...(extra.get(r.id) ?? [])].filter(Boolean).join("\n"), ownerId: r.owner, ownerName: r.name, hidden: Boolean(r.hidden), earlier: earlier.get(r.id) });
  const commentIds = by("comment");
  if (commentIds.length)
    for (const r of await db
      .select({ id: schema.comments.id, text: schema.comments.body, owner: schema.comments.authorId, hidden: schema.comments.hiddenAt, name: schema.profiles.displayName })
      .from(schema.comments)
      .leftJoin(schema.profiles, eq(schema.profiles.userId, schema.comments.authorId))
      .where(inArray(schema.comments.id, commentIds)))
      out.set(r.id, { text: r.text, ownerId: r.owner, ownerName: r.name, hidden: Boolean(r.hidden) });
  const eventIds = by("event");
  if (eventIds.length)
    for (const r of await db
      .select({ id: schema.events.id, text: schema.events.title, owner: schema.events.creatorId, hidden: schema.events.hiddenAt, name: schema.profiles.displayName })
      .from(schema.events)
      .leftJoin(schema.profiles, eq(schema.profiles.userId, schema.events.creatorId))
      .where(inArray(schema.events.id, eventIds)))
      out.set(r.id, { text: r.text, ownerId: r.owner, ownerName: r.name, hidden: Boolean(r.hidden) });
  // Messages: only the reported message itself is visible to moderators, never the conversation.
  const msgIds = by("message");
  if (msgIds.length)
    for (const r of await db
      .select({ id: schema.messages.id, text: schema.messages.body, owner: schema.messages.senderId, name: schema.profiles.displayName })
      .from(schema.messages)
      .leftJoin(schema.profiles, eq(schema.profiles.userId, schema.messages.senderId))
      .where(inArray(schema.messages.id, msgIds)))
      out.set(r.id, { text: r.text, ownerId: r.owner, ownerName: r.name, hidden: false });
  const profileIds = by("profile");
  if (profileIds.length)
    for (const r of await db
      .select({ id: schema.profiles.userId, name: schema.profiles.displayName, bio: schema.profiles.bio })
      .from(schema.profiles)
      .where(inArray(schema.profiles.userId, profileIds)))
      out.set(r.id, { text: r.bio ?? "", ownerId: r.id, ownerName: r.name, hidden: false });
  const storyIds = by("story");
  if (storyIds.length)
    for (const r of await db
      .select({ id: schema.stories.id, owner: schema.stories.authorId, hidden: schema.stories.hiddenAt, name: schema.profiles.displayName })
      .from(schema.stories)
      .leftJoin(schema.profiles, eq(schema.profiles.userId, schema.stories.authorId))
      .where(inArray(schema.stories.id, storyIds)))
      out.set(r.id, { text: "", ownerId: r.owner, ownerName: r.name, hidden: Boolean(r.hidden) });
  return out;
}

export default async function ReportsPage() {
  await requireAdmin();
  const t = await getTranslations("admin.reports");
  // One card per target; independent reporters raise its priority.
  const grouped = await db
    .select({
      targetType: schema.reports.targetType,
      targetId: schema.reports.targetId,
      reports: sql<number>`count(*)::int`,
      firstAt: sql<Date>`min(${schema.reports.createdAt})`,
      reasons: sql<string[]>`array_agg(distinct ${schema.reports.reason})`,
      details: sql<string[]>`array_remove(array_agg(${schema.reports.details}), null)`,
      reportId: sql<string>`(array_agg(${schema.reports.id} order by ${schema.reports.createdAt}))[1]`,
    })
    .from(schema.reports)
    .where(eq(schema.reports.status, "open"))
    .groupBy(schema.reports.targetType, schema.reports.targetId)
    .orderBy(desc(sql`count(*)`), sql`min(${schema.reports.createdAt})`)
    .limit(50);
  const pv = await previews(grouped);
  const appeals = await db
    .select({ a: schema.moderationActions, name: schema.profiles.displayName })
    .from(schema.moderationActions)
    .leftJoin(schema.profiles, eq(schema.profiles.userId, schema.moderationActions.subjectUserId))
    .where(and(isNotNull(schema.moderationActions.appealedAt), isNull(schema.moderationActions.appealDecision)))
    .orderBy(schema.moderationActions.appealedAt);

  return (
    <div className="flex flex-col gap-10">
      {appeals.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-semibold">{t("appeals")}</h2>
          <ul className="flex flex-col gap-3">
            {appeals.map(({ a, name }) => (
              <AppealCard
                key={a.id}
                appeal={{ id: a.id, action: a.action, reason: a.reason, appeal: a.appealText ?? "", name: name ?? "" }}
              />
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2 className="mb-3 text-lg font-semibold">{t("queue")}</h2>
        {!grouped.length ? (
          <EmptyState title={t("emptyTitle")} body={t("emptyBody")} />
        ) : (
          <ul className="flex flex-col gap-3">
            {grouped.map((g) => {
              const p = pv.get(g.targetId);
              return (
                <ReportCard
                  key={`${g.targetType}:${g.targetId}`}
                  r={{
                    reportId: g.reportId,
                    targetType: g.targetType,
                    targetId: g.targetId,
                    count: g.reports,
                    reasons: g.reasons,
                    details: g.details,
                    preview: p?.text ?? "",
                    earlier: p?.earlier ?? [],
                    ownerId: p?.ownerId ?? null,
                    ownerName: p?.ownerName ?? null,
                    hidden: p?.hidden ?? false,
                    firstAt: new Date(g.firstAt).toISOString(),
                  }}
                />
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
