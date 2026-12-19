"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { verifyEmailAction, type AuthFormState } from "../actions";
import { AuthHeading, FormAlert } from "@/components/auth/auth-stage";
import { CodeInput } from "@/components/auth/code-input";
import { ResendCode } from "@/components/auth/resend-code";
import { SignUpSteps } from "@/components/auth/sign-up-steps";
import { useErrorText } from "@/components/auth/use-error-text";
import { Button } from "@/components/ui/button";

export function VerifyForm({ email, resent }: { email: string; resent: boolean }) {
  const t = useTranslations("auth.verify");
  const errorText = useErrorText();
  const [state, action, pending] = useActionState<AuthFormState, FormData>(verifyEmailAction, null);
  return (
    <div className="flex flex-col gap-6">
      <SignUpSteps current={1} />
      <AuthHeading
        title={t("title")}
        body={t.rich("body", { email: () => <bdi className="bidi-isolate font-semibold text-foreground">{email}</bdi> })}
      />
      {resent && !state && <FormAlert tone="info">{t("resentNotice")}</FormAlert>}
      {state?.error && <FormAlert>{errorText(state.error)}</FormAlert>}
      <form action={action} className="flex flex-col gap-6">
        <input type="hidden" name="email" value={email} />
        <CodeInput name="otp" invalid={Boolean(state?.error)} />
        <Button type="submit" size="lg" loading={pending} className="w-full">
          {t("submit")}
        </Button>
      </form>
      <ResendCode email={email} purpose="email-verification" />
      <p className="text-center text-sm text-muted-foreground">
        <Link href="/auth/sign-up" className="hover:underline">
          {t("wrongEmail")}
        </Link>
      </p>
    </div>
  );
}
