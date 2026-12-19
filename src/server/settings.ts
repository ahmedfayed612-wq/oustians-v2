import "server-only";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getAuthors } from "./feed";

export async function blockedUsers(me: string) {
  const rows = await db.select({ id: schema.blocks.blockedId }).from(schema.blocks).where(eq(schema.blocks.blockerId, me)).orderBy(desc(schema.blocks.createdAt));
  const a = await getAuthors(rows.map((r) => r.id));
  return rows.map((r) => a.get(r.id)).filter((x) => Boolean(x)) as NonNullable<ReturnType<typeof a.get>>[];
}
