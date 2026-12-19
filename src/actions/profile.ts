"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { memberOrThrow } from "@/server/viewer";
import { fail, run } from "@/server/action";
import { ownsKey } from "@/server/storage";

export async function dismissChecklistAction() {
  return run(z.object({}), {}, async () => {
    const v = await memberOrThrow();
    await db.update(schema.profiles).set({ onboardingDismissedAt: new Date() }).where(eq(schema.profiles.userId, v.user.id));
    return null;
  });
}

const privacySchema = z.object({
  isPrivate: z.boolean(),
  hideBio: z.boolean(),
  hideFaculty: z.boolean(),
  hideYear: z.boolean(),
});

export async function updatePrivacyAction(input: z.infer<typeof privacySchema>) {
  return run(privacySchema, input, async (d) => {
    const v = await memberOrThrow();
    await db.update(schema.profiles).set(d).where(eq(schema.profiles.userId, v.user.id));
    revalidatePath("/", "layout");
    return null;
  });
}

export async function setCoverAction(key: string | null) {
  return run(z.string().max(200).nullable(), key, async (k) => {
    const v = await memberOrThrow();
    if (k && !ownsKey(k, "cover", v.user.id)) fail("forbidden");
    await db.update(schema.profiles).set({ coverKey: k }).where(eq(schema.profiles.userId, v.user.id));
    revalidatePath("/", "layout");
    return null;
  });
}
