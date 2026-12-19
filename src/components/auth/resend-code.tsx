"use client";

import { useActionState, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { resendCodeAction, type AuthFormState } from "@/app/auth/actions";
import { useErrorText } from "./use-error-text";

export function ResendCode({ email, purpose }: { email: string; purpose: "email-verification" | "forget-password" }) {
  const t = useTranslations("auth.verify");
  const errorText = useErrorText();
  const [state, action, pending] = useActionState<AuthFormState, FormData>(resendCodeAction, null);
  const [left, setLeft] = useState(60);
  // Restart the countdown when a new code goes out (state adjusted during render).
  const [seenState, setSeenState] = useState(state);
  if (state !== seenState) {
    setSeenState(state);
    if (state?.info) setLeft(60);
  }
  useEffect(() => {
    if (left <= 0) return;
    const h = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(h);
  }, [left]);
  return (
    <form action={action} className="text-center text-sm text-muted-foreground">
      <input type="hidden" name="email" value={email} />
      <input type="hidden" name="purpose" value={purpose} />
      {state?.error ? <p className="mb-2 text-destructive">{errorText(state.error)}</p> : null}
      {state?.info ? <p className="mb-2 text-success">{t("resent")}</p> : null}
      {left > 0 ? (
        <span>{t("resendIn", { seconds: left })}</span>
      ) : (
        <button type="submit" disabled={pending} className="font-semibold text-primary hover:underline disabled:opacity-60">
          {t("resend")}
        </button>
      )}
    </form>
  );
}
