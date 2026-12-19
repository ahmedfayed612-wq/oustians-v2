"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { resetPasswordAction, type AuthFormState } from "../actions";
import { AuthHeading, FormAlert } from "@/components/auth/auth-stage";
import { CodeInput } from "@/components/auth/code-input";
import { ResendCode } from "@/components/auth/resend-code";
import { useErrorText } from "@/components/auth/use-error-text";
import { Input } from "@/components/ui/field";
import { Button } from "@/components/ui/button";

export function ResetForm({ email }: { email: string }) {
  const t = useTranslations("auth.reset");
  const errorText = useErrorText();
  const [state, action, pending] = useActionState<AuthFormState, FormData>(resetPasswordAction, null);
  return (
    <div className="flex flex-col gap-6">
      <AuthHeading
        title={t("title")}
        body={t.rich("body", { email: () => <bdi className="bidi-isolate font-semibold text-foreground">{email}</bdi> })}
      />
      {state?.error && state.field !== "password" && <FormAlert>{errorText(state.error)}</FormAlert>}
      <form action={action} className="flex flex-col gap-5" noValidate>
        <input type="hidden" name="email" value={email} />
        <CodeInput name="otp" invalid={state?.error === "code_invalid"} />
        <Input
          label={t("newPassword")}
          name="password"
          type="password"
          autoComplete="new-password"
          ltr
          hint={t("passwordHint")}
          error={state?.field === "password" ? errorText(state.error) : null}
        />
        <Button type="submit" size="lg" loading={pending} className="w-full">
          {t("submit")}
        </Button>
      </form>
      <ResendCode email={email} purpose="forget-password" />
    </div>
  );
}
