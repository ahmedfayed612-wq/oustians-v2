"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { forgotPasswordAction, type AuthFormState } from "../actions";
import { AuthHeading } from "@/components/auth/auth-stage";
import { useErrorText } from "@/components/auth/use-error-text";
import { Input } from "@/components/ui/field";
import { Button } from "@/components/ui/button";

export default function ForgotPasswordPage() {
  const t = useTranslations("auth.forgot");
  const errorText = useErrorText();
  const [state, action, pending] = useActionState<AuthFormState, FormData>(forgotPasswordAction, null);
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <AuthHeading title={t("title")} body={t("body")} />
      <Input label={t("email")} name="email" type="email" autoComplete="email" ltr required error={errorText(state?.error)} />
      <Button type="submit" size="lg" loading={pending} className="w-full">
        {t("submit")}
      </Button>
      <Link href="/auth/sign-in" className="text-center text-sm font-medium text-primary hover:underline">
        {t("back")}
      </Link>
    </form>
  );
}
