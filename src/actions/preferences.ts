"use server";

import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { isLocale, LOCALE_COOKIE } from "@/i18n/config";
import { getSessionUser } from "@/server/viewer";

export async function setLocaleAction(locale: string) {
  if (!isLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  const user = await getSessionUser();
  if (user) await db.update(schema.profiles).set({ locale }).where(eq(schema.profiles.userId, user.id));
}
