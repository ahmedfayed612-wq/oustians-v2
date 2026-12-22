"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { memberOrThrow } from "@/server/viewer";
import { fail, run } from "@/server/action";
import { limit } from "@/server/limit";
import { ownsKey } from "@/server/storage";
import { markStorySeen } from "@/server/stories";

export async function createStoryAction(input: { key: string; width: number; height: number }) {
  return run(
    z.object({ key: z.string().max(200), width: z.number().int().positive(), height: z.number().int().positive() }),
    input,
    async (d) => {
      const v = await memberOrThrow();
      await limit(v.user.id, "story");
      if (!ownsKey(d.key, "story", v.user.id)) fail("forbidden");
      await db.insert(schema.stories).values({ authorId: v.user.id, storageKey: d.key, width: d.width, height: d.height });
      revalidatePath("/");
      return null;
    },
  );
}

export async function seenStoryAction(storyId: string) {
  return run(z.string().uuid(), storyId, async (id) => {
    const v = await memberOrThrow();
    await markStorySeen(v.user.id, id);
    return null;
  });
}

export async function deleteStoryAction(storyId: string) {
  return run(z.string().uuid(), storyId, async (id) => {
    const v = await memberOrThrow();
    // Expire it now; the cleanup job removes the image 48 h later.
    const res = await db
      .update(schema.stories)
      .set({ expiresAt: new Date() })
      .where(and(eq(schema.stories.id, id), eq(schema.stories.authorId, v.user.id)))
      .returning({ id: schema.stories.id });
    if (!res.length) fail("not_found");
    revalidatePath("/");
    return null;
  });
}
