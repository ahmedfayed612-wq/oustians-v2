"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { signInAction, type AuthFormState } from "../actions";
import { AuthHeading, FormAlert } from "@/components/auth/auth-stage";
import { useErrorText } from "@/components/auth/use-error-text";
import { Input } from "@/components/ui/field";
import { Button } from "@/components/ui/button";

export function SignInForm({ reset, next }: { reset: boolean; next: string }) {
  const t = useTranslations("auth.signIn");
  const errorText = useErrorText();
  const [state, action, pending] = useActionState<AuthFormState, FormData>(signInAction, null);
  const err = state?.error;
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <AuthHeading title={t("title")} body={t("subtitle")} />
      {reset && !state && <FormAlert tone="success">{t("resetDone")}</FormAlert>}
      {next && !state && !reset && <FormAlert tone="info">{t("toSee")}</FormAlert>}
      {err && !state?.field && (
        <FormAlert>
          {err === "locked"
            ? errorText("locked", { minutes: state?.minutes ?? 15 })
            : err === "invalid_credentials" && state?.info && Number(state.info) <= 2
              ? `${errorText(err)} ${t("attemptsLeft", { count: Number(state.info) })}`
              : errorText(err)}
        </FormAlert>
      )}
      <input type="hidden" name="next" value={next} />
      <Input
        label={t("email")}
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        ltr
        required
        defaultValue={state?.values?.email}
        error={state?.field === "email" ? errorText(err) : null}
      />
      <Input
        label={t("password")}
        name="password"
        type="password"
        autoComplete="current-password"
        ltr
        required
        error={state?.field === "password" ? errorText(err) : null}
      />
      <div className="-mt-2 flex justify-end">
        <Link href="/auth/forgot-password" className="text-sm font-medium text-primary hover:underline">
          {t("forgot")}
        </Link>
      </div>
      <Button type="submit" size="lg" loading={pending} className="w-full">
        {t("submit")}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        {t("noAccount")}{" "}
        <Link href="/auth/sign-up" className="font-semibold text-primary hover:underline">
          {t("createAccount")}
        </Link>
      </p>
    </form>
  );
}
