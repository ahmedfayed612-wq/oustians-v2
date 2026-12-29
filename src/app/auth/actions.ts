"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { auth } from "@/lib/auth/server";
import { NEXT_COOKIE, safeNext } from "@/lib/next-path";
import { addressKey, emailKey, overLimit } from "@/server/limit";

export type AuthFormState = {
  error?: string;
  field?: string;
  info?: string;
  minutes?: number;
  values?: Record<string, string>;
} | null;

const email = z.string().trim().toLowerCase().email("email_invalid").max(254);
const password = z
  .string()
  .min(8, "password_short")
  .max(128, "password_long")
  .regex(/[A-Za-z\u0600-\u06FF]/, "password_letter")
  .regex(/[0-9\u0660-\u0669]/, "password_digit");
const otp = z
  .string()
  .trim()
  .regex(/^[0-9]{6}$/, "code_invalid");

type AuthErr = { code?: string; status?: number; message?: string } | null | undefined;

function mapAuthError(err: AuthErr): string {
  const code = err?.code ?? "";
  if (code === "invalid_credentials") return "invalid_credentials";
  if (code === "email_not_confirmed") return "email_not_verified";
  if (code === "user_already_exists" || code === "email_exists") return "email_taken";
  if (code === "weak_password") return "password_weak";
  if (code.startsWith("over_")) return "rate_limited";
  if (code === "invalid_grant" || code === "validation_failed" || code === "bad_jwt") return "code_invalid";
  if (err?.status === 429) return "rate_limited";
  return "auth_unavailable";
}

/** Each code is an email to someone: stop one person, or one address, sending many. */
const tooManyCodes = async (email: string) => (await overLimit(emailKey(email), "codeEmail")) || (await overLimit(await addressKey(), "codeAddress"));

const lockSettings = async () => {
  const [c] = await db
    .select({ settings: schema.campuses.settings })
    .from(schema.campuses)
    .where(eq(schema.campuses.slug, "oust"));
  return { max: c?.settings.loginMaxFailures ?? 5, minutes: c?.settings.loginLockMinutes ?? 15 };
};

// ---------------------------------------------------------------------------
// Sign up: email + password, then a 6-digit code by email. No invite codes (D-04).
// ---------------------------------------------------------------------------
const signUpSchema = z.object({
  name: z.string().trim().min(2, "name_short").max(60, "name_long"),
  email,
  password,
  terms: z.literal("on", { message: "terms_required" }),
});

export async function signUpAction(_: AuthFormState, form: FormData): Promise<AuthFormState> {
  const values = { name: String(form.get("name") ?? ""), email: String(form.get("email") ?? "") };
  const parsed = signUpSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    return { error: i.message, field: String(i.path[0]), values };
  }
  if (await overLimit(await addressKey(), "signUpAddress")) return { error: "rate_limited", values };
  const { error } = await auth.signUp.email({
    name: parsed.data.name,
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error) return { error: mapAuthError(error), values };
  redirect(`/auth/verify-email?email=${encodeURIComponent(parsed.data.email)}`);
}

// ---------------------------------------------------------------------------
// Sign in with a pause after repeated wrong passwords (D-14: 5 → 15 minutes).
// ---------------------------------------------------------------------------
const signInSchema = z.object({ email, password: z.string().min(1, "password_required").max(128) });

export async function signInAction(_: AuthFormState, form: FormData): Promise<AuthFormState> {
  const values = { email: String(form.get("email") ?? "") };
  const parsed = signInSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    return { error: i.message, field: String(i.path[0]), values };
  }
  const key = parsed.data.email;
  const [attempt] = await db.select().from(schema.loginAttempts).where(eq(schema.loginAttempts.email, key));
  if (attempt?.lockedUntil && attempt.lockedUntil > new Date()) {
    const minutes = Math.ceil((attempt.lockedUntil.getTime() - Date.now()) / 60000);
    return { error: "locked", minutes, values };
  }
  // Counted before the password is checked, so many guesses sent at the same moment can't slip past the pause.
  if (await overLimit(emailKey(key), "signInEmail")) return { error: "rate_limited", values };

  const { error } = await auth.signIn.email({ email: key, password: parsed.data.password });
  if (error) {
    const code = mapAuthError(error);
    if (code === "email_not_verified") {
      if (await tooManyCodes(key)) return { error: "rate_limited", values };
      await auth.emailOtp.sendVerificationOtp({ email: key, type: "email-verification" });
      redirect(`/auth/verify-email?email=${encodeURIComponent(key)}&resent=1`);
    }
    if (code === "invalid_credentials") {
      const { max, minutes } = await lockSettings();
      const [row] = await db
        .insert(schema.loginAttempts)
        .values({ email: key, failures: 1 })
        .onConflictDoUpdate({
          target: schema.loginAttempts.email,
          set: {
            failures: sql`case when ${schema.loginAttempts.lockedUntil} is not null and ${schema.loginAttempts.lockedUntil} <= now() then 1 else ${schema.loginAttempts.failures} + 1 end`,
            lockedUntil: sql`case when ${schema.loginAttempts.lockedUntil} > now() then ${schema.loginAttempts.lockedUntil} end`,
            updatedAt: sql`now()`,
          },
        })
        .returning();
      if (row.failures >= max) {
        await db
          .update(schema.loginAttempts)
          .set({ failures: 0, lockedUntil: sql`now() + make_interval(mins => ${minutes})` })
          .where(eq(schema.loginAttempts.email, key));
        return { error: "locked", minutes, values };
      }
      return { error: "invalid_credentials", values, info: String(max - row.failures) };
    }
    return { error: code, values };
  }
  await db.delete(schema.loginAttempts).where(eq(schema.loginAttempts.email, key));
  const jar = await cookies();
  const next = safeNext(String(form.get("next") ?? "")) ?? safeNext(jar.get(NEXT_COOKIE)?.value);
  jar.delete(NEXT_COOKIE);
  redirect(next ?? "/");
}

// ---------------------------------------------------------------------------
// Email verification code
// ---------------------------------------------------------------------------
export async function verifyEmailAction(_: AuthFormState, form: FormData): Promise<AuthFormState> {
  const parsed = z.object({ email, otp }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (await overLimit(emailKey(parsed.data.email), "codeCheck")) return { error: "rate_limited" };
  const { error } = await auth.emailOtp.verifyEmail({ email: parsed.data.email, otp: parsed.data.otp });
  if (error) return { error: mapAuthError(error) === "rate_limited" ? "rate_limited" : "code_invalid" };
  // Auto sign-in after verification is on for this branch; the gate sends the
  // member on to profile setup.
  redirect("/");
}

export async function resendCodeAction(_: AuthFormState, form: FormData): Promise<AuthFormState> {
  const parsed = z.object({ email, purpose: z.enum(["email-verification", "forget-password"]) }).safeParse(
    Object.fromEntries(form),
  );
  if (!parsed.success) return { error: "email_invalid" };
  if (await tooManyCodes(parsed.data.email)) return { error: "rate_limited" };
  const { error } = await auth.emailOtp.sendVerificationOtp({ email: parsed.data.email, type: parsed.data.purpose });
  if (error) return { error: mapAuthError(error) };
  return { info: "code_sent" };
}

// ---------------------------------------------------------------------------
// Password reset by code
// ---------------------------------------------------------------------------
export async function forgotPasswordAction(_: AuthFormState, form: FormData): Promise<AuthFormState> {
  const parsed = z.object({ email }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "email_invalid", field: "email" };
  if (await tooManyCodes(parsed.data.email)) return { error: "rate_limited" };
  // Same response whether or not the account exists.
  await auth.emailOtp.sendVerificationOtp({ email: parsed.data.email, type: "forget-password" });
  redirect(`/auth/reset-password?email=${encodeURIComponent(parsed.data.email)}`);
}

export async function resetPasswordAction(_: AuthFormState, form: FormData): Promise<AuthFormState> {
  const parsed = z.object({ email, otp, password }).safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    return { error: i.message, field: String(i.path[0]) };
  }
  if (await overLimit(emailKey(parsed.data.email), "codeCheck")) return { error: "rate_limited" };
  const { error } = await auth.emailOtp.resetPassword(parsed.data);
  if (error) return { error: mapAuthError(error) === "password_weak" ? "password_weak" : "code_invalid" };
  await db.delete(schema.loginAttempts).where(eq(schema.loginAttempts.email, parsed.data.email));
  redirect("/auth/sign-in?reset=1");
}

export async function signOutAction() {
  await auth.signOut();
  redirect("/auth/sign-in");
}
