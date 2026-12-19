"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { memberOrThrow } from "@/server/viewer";
import { run } from "@/server/action";
import { listNotifications, markAllRead } from "@/server/notifications";

export async function loadNotificationsAction(before: string | null) {
  return run(z.string().datetime().nullable(), before, async (b) => {
    const v = await memberOrThrow();
    return listNotifications(v.user.id, b);
  });
}

export async function markAllReadAction() {
  return run(z.object({}), {}, async () => {
    const v = await memberOrThrow();
    await markAllRead(v.user.id);
    return null;
  });
}

export async function markReadAction(id: string) {
  return run(z.string().uuid(), id, async (nid) => {
    const v = await memberOrThrow();
    await db.update(schema.notifications).set({ readAt: new Date() }).where(and(eq(schema.notifications.id, nid), eq(schema.notifications.userId, v.user.id)));
    return null;
  });
}
