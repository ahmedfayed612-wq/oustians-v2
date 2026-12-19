"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { signUpAction, type AuthFormState } from "../actions";
import { AuthHeading, FormAlert } from "@/components/auth/auth-stage";
import { useErrorText } from "@/components/auth/use-error-text";
import { Input } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { SignUpSteps } from "@/components/auth/sign-up-steps";

export function SignUpForm() {
  const t = useTranslations("auth.signUp");
  const errorText = useErrorText();
  const [state, action, pending] = useActionState<AuthFormState, FormData>(signUpAction, null);
  const err = state?.error;
  const fieldErr = (f: string) => (state?.field === f ? errorText(err) : null);
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <SignUpSteps current={0} />
      <AuthHeading title={t("title")} body={t("subtitle")} />
      {err && !state?.field && <FormAlert>{errorText(err)}</FormAlert>}
      <Input label={t("name")} name="name" autoComplete="name" required defaultValue={state?.values?.name} error={fieldErr("name")} />
      <Input
        label={t("email")}
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        ltr
        required
        defaultValue={state?.values?.email}
        error={fieldErr("email")}
      />
      <Input
        label={t("password")}
        name="password"
        type="password"
        autoComplete="new-password"
        ltr
        required
        hint={t("passwordHint")}
        error={fieldErr("password")}
      />
      <label className="flex items-start gap-3 text-sm text-muted-foreground">
        <input type="checkbox" name="terms" className="mt-1 size-4 accent-[var(--primary)]" required />
        <span>
          {t.rich("terms", {
            link: (c) => (
              <Link href="/legal" className="font-medium text-primary hover:underline">
                {c}
              </Link>
            ),
          })}
        </span>
      </label>
      {state?.field === "terms" && <FormAlert>{errorText(err)}</FormAlert>}
      <Button type="submit" size="lg" loading={pending} className="w-full">
        {t("submit")}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        {t("haveAccount")}{" "}
        <Link href="/auth/sign-in" className="font-semibold text-primary hover:underline">
          {t("signIn")}
        </Link>
      </p>
    </form>
  );
}
