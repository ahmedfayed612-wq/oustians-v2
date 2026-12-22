import "server-only";
import { and, desc, eq, ne, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { activeMember, blockedEitherWay, connectedTo, relationBetween, type Relation } from "./graph";
import { getAuthors, type AuthorDTO } from "./feed";
import { closenessOf, pointsCte } from "./ranking";
import { signedUrl } from "./storage";

export type ProfileView = {
  id: string;
  name: string;
  handle: string;
  avatarUrl: string | null;
  coverUrl: string | null;
  accountType: "student" | "faculty" | "staff";
  roleVerified: boolean;
  bio: string | null;
  faculty: string | null;
  graduationYear: number | null;
  verified: boolean;
  organizer: boolean;
  isAdmin: boolean;
  isPrivate: boolean;
  /** False when a private profile is shown to someone who isn't connected. */
  full: boolean;
  connectionCount: number;
  postCount: number;
  mutuals: AuthorDTO[];
  relation: Relation;
};

/**
 * Privacy-aware profile. Blocked either way → null (looks like no such
 * person). Private + not connected → name, photo and handle only.
 */
export async function getProfileByHandle(me: string, handle: string, retryDays: number): Promise<ProfileView | null> {
  const [p] = await db
    .select()
    .from(schema.profiles)
    .where(and(sql`lower(${schema.profiles.handle}) = ${handle.toLowerCase()}`, sql`${schema.profiles.status} in ('approved','suspended')`, sql`${schema.profiles.deletionRequestedAt} is null`));
  if (!p) return null;
  const relation = await relationBetween(me, p.userId, retryDays);
  // Blocked by them: looks like no such person. Blocked by you: a minimal page so you can unblock.
  if (relation.blockedMe) return null;
  const self = relation.self;
  const full = !relation.blockedByMe && (self || !p.isPrivate || relation.connection === "connected");
  const [[cc], [pc], mutualRows, avatarUrl, coverUrl] = await Promise.all([
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.connections)
      .where(and(eq(schema.connections.status, "accepted"), or(eq(schema.connections.userLow, p.userId), eq(schema.connections.userHigh, p.userId)))),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.posts)
      .where(and(eq(schema.posts.authorId, p.userId), sql`${schema.posts.deletedAt} is null and ${schema.posts.hiddenAt} is null`)),
    self
      ? Promise.resolve([] as { id: string }[])
      : db.execute<{ id: string }>(sql`
          select x.id from (
            select case when c.user_low = ${p.userId} then c.user_high else c.user_low end as id
            from connections c where c.status = 'accepted' and (c.user_low = ${p.userId} or c.user_high = ${p.userId})
          ) x where ${connectedTo(me, sql`x.id`)} and not ${blockedEitherWay(me, sql`x.id`)} limit 6`).then((r) => r.rows),
    signedUrl(p.avatarKey),
    full ? signedUrl(p.coverKey) : Promise.resolve(null),
  ]);
  const mutualMap = await getAuthors(mutualRows.map((r) => r.id));
  return {
    id: p.userId,
    name: p.displayName ?? "",
    handle: p.handle ?? "",
    avatarUrl,
    coverUrl,
    accountType: p.accountType,
    bio: full && (self || !p.hideBio) ? p.bio : null,
    faculty: full && (self || !p.hideFaculty) ? p.faculty : null,
    graduationYear: full && (self || !p.hideYear) ? p.graduationYear : null,
    verified: (p.accountType !== "student" && p.roleVerified) || p.isVerifiedOrganizer,
    roleVerified: p.roleVerified,
    organizer: p.isVerifiedOrganizer,
    isAdmin: p.isAdmin,
    isPrivate: p.isPrivate,
    full,
    connectionCount: cc.n,
    postCount: full ? pc.n : 0,
    mutuals: [...mutualMap.values()],
    relation,
  };
}

/** Accepted connections of a user, if the viewer may see them. */
export async function listConnections(me: string, userId: string, limit = 200) {
  const rows = await db.execute<{ id: string }>(sql`
    select case when c.user_low = ${userId} then c.user_high else c.user_low end as id
    from connections c
    where c.status = 'accepted' and (c.user_low = ${userId} or c.user_high = ${userId})
    order by c.responded_at desc nulls last limit ${limit}`);
  const ids = rows.rows.map((r) => r.id);
  const visible = ids.length
    ? await db.execute<{ id: string }>(sql`select p.user_id as id from profiles p where p.user_id = any(${sql.param(ids)}::uuid[]) and ${activeMember} and not ${blockedEitherWay(me, sql`p.user_id`)}`)
    : { rows: [] };
  const okIds = new Set(visible.rows.map((r) => r.id));
  const authors = await getAuthors(ids.filter((i) => okIds.has(i)));
  return ids.filter((i) => okIds.has(i)).map((i) => authors.get(i)!);
}

export async function pendingRequests(me: string) {
  const rows = await db
    .select({ requester: schema.connections.requesterId, createdAt: schema.connections.createdAt })
    .from(schema.connections)
    .where(and(eq(schema.connections.status, "pending"), ne(schema.connections.requesterId, me), or(eq(schema.connections.userLow, me), eq(schema.connections.userHigh, me))))
    .orderBy(desc(schema.connections.createdAt))
    .limit(50);
  const a = await getAuthors(rows.map((r) => r.requester));
  return rows.map((r) => a.get(r.requester)!).filter(Boolean);
}

/**
 * Search approved OUST members by name or handle (trigram index). Arabic
 * spelling variants match (fold_name). Exact handle first, then names with a
 * word starting with the text, then the people you know best. Blocks hidden both ways.
 */
export async function searchPeople(me: string, q: string, limit = 30) {
  const term = q.trim().replace(/^@/, "");
  if (term.length < 2) return [];
  const safe = term.replace(/[%_\\]/g, (m) => "\\" + m);
  const rows = await db.execute<{ id: string; mutuals: number; faculty: string | null }>(sql`
    with ${pointsCte(me)}
    select p.user_id as id,
      case when p.hide_faculty or p.is_private then null else p.faculty end as faculty,
      (select count(*)::int from connections a join connections b
         on (case when a.user_low = ${me} then a.user_high else a.user_low end) = (case when b.user_low = p.user_id then b.user_high else b.user_low end)
       where a.status = 'accepted' and b.status = 'accepted'
         and (a.user_low = ${me} or a.user_high = ${me}) and (b.user_low = p.user_id or b.user_high = p.user_id)) as mutuals
    from profiles p left join points pt on pt.who = p.user_id
    where ${activeMember} and p.user_id <> ${me}
      and not ${blockedEitherWay(me, sql`p.user_id`)}
      and (fold_name(p.display_name) like '%' || fold_name(${safe}) || '%' or p.handle ilike ${`%${safe}%`})
    order by (lower(p.handle) = lower(${term})) desc,
      (' ' || fold_name(p.display_name) like '% ' || fold_name(${safe}) || '%' or p.handle ilike ${`${safe}%`}) desc,
      ${closenessOf(sql`pt.pts`)} desc, mutuals desc,
      similarity(coalesce(p.display_name,'') || ' ' || coalesce(p.handle,''), ${term}) desc
    limit ${limit}`);
  const a = await getAuthors(rows.rows.map((r) => r.id));
  return rows.rows.map((r) => ({ ...a.get(r.id)!, mutuals: r.mutuals, faculty: r.faculty }));
}
