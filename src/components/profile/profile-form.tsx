"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { Camera, Check, X } from "lucide-react";
import { checkHandleAction, submitProfileAction } from "@/actions/onboarding";
import { shrinkImage } from "@/lib/upload";
import { useErrorText } from "@/components/auth/use-error-text";
import { FormAlert } from "@/components/auth/auth-stage";
import { Avatar } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/field";

export type ProfileFormValues = {
  displayName: string;
  handle: string;
  accountType: "student" | "faculty" | "staff";
  faculty: string;
  graduationYear: number | null;
  bio: string;
  avatarUrl: string | null;
};

export function ProfileForm({
  initial,
  mode,
  redirectTo,
}: {
  initial: ProfileFormValues;
  mode: "setup" | "edit";
  redirectTo: string;
}) {
  const t = useTranslations("profileForm");
  const errorText = useErrorText();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<{ code: string; field?: string } | null>(null);
  const [type, setType] = useState(initial.accountType);
  const [preview, setPreview] = useState<string | null>(initial.avatarUrl);
  const [handleState, setHandleState] = useState<"idle" | "checking" | "ok" | "taken" | "format">("idle");
  const fileRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onHandle = (value: string) => {
    if (timer.current) clearTimeout(timer.current);
    if (!value) return setHandleState("idle");
    setHandleState("checking");
    timer.current = setTimeout(async () => {
      const r = await checkHandleAction(value);
      setHandleState(r.available ? "ok" : r.reason === "handle_format" ? "format" : "taken");
    }, 350);
  };

  const year = new Date().getFullYear();
  const years = Array.from({ length: 12 }, (_, i) => String(year - 4 + i));
  const fieldErr = (f: string) => (error?.field === f ? errorText(error.code) : null);

  return (
    <form
      className="flex flex-col gap-5"
      noValidate
      action={(form) =>
        start(async () => {
          setError(null);
          const avatar = form.get("avatar");
          if (avatar instanceof File && avatar.size > 0) {
            try {
              form.set("avatar", await shrinkImage(avatar));
            } catch (e) {
              return setError({ code: (e as Error).message });
            }
          }
          const res = await submitProfileAction(form);
          if (!res.ok) return setError({ code: res.error, field: res.field });
          router.replace(redirectTo);
          router.refresh();
        })
      }
    >
      {error && !error.field && <FormAlert>{errorText(error.code)}</FormAlert>}

      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="group relative rounded-full"
          aria-label={t("avatar")}
        >
          <Avatar src={preview} name={initial.displayName} size={80} />
          <span className="absolute inset-0 grid place-items-center rounded-full bg-black/35 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            <Camera className="size-6" aria-hidden />
          </span>
          <span className="absolute -bottom-0.5 -end-0.5 grid size-7 place-items-center rounded-full border-2 border-background bg-primary text-primary-foreground">
            <Camera className="size-3.5" aria-hidden />
          </span>
        </button>
        <div className="text-sm">
          <p className="font-medium">{t("avatar")}</p>
          <p className="text-muted-foreground">{t("avatarHint")}</p>
        </div>
        <input
          ref={fileRef}
          type="file"
          name="avatar"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) setPreview(URL.createObjectURL(f));
          }}
        />
      </div>

      <Input label={t("displayName")} name="displayName" defaultValue={initial.displayName} required autoComplete="name" error={fieldErr("displayName")} />

      <div className="relative">
        <Input
          label={t("handle")}
          name="handle"
          defaultValue={initial.handle}
          required
          ltr
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          onChange={(e) => onHandle(e.target.value.toLowerCase())}
          hint={t("handleHint")}
          error={
            fieldErr("handle") ??
            (handleState === "taken" ? errorText("handle_taken") : handleState === "format" ? errorText("handle_format") : null)
          }
          className="ps-8"
        />
        <span className="pointer-events-none absolute start-3.5 top-[38px] text-muted-foreground" dir="ltr">
          @
        </span>
        <AnimatePresence>
          {handleState === "ok" && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              className="absolute end-3 top-[37px] grid size-6 place-items-center rounded-full bg-success-surface text-success"
              aria-label={t("handleOk")}
            >
              <Check className="size-4" />
            </motion.span>
          )}
          {(handleState === "taken" || handleState === "format") && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              className="absolute end-3 top-[37px] grid size-6 place-items-center rounded-full bg-destructive-surface text-destructive"
            >
              <X className="size-4" aria-hidden />
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      {mode === "edit" ? (
        <input type="hidden" name="accountType" value={type} />
      ) : (
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-medium">{t("accountType")}</legend>
        <div className="grid grid-cols-3 gap-2">
          {(["student", "faculty", "staff"] as const).map((k) => (
            <label
              key={k}
              className="relative flex cursor-pointer items-center justify-center rounded-md border border-input bg-card px-3 py-3 text-sm font-medium transition-colors has-[:checked]:border-primary has-[:checked]:bg-secondary has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
            >
              <input
                type="radio"
                name="accountType"
                value={k}
                checked={type === k}
                onChange={() => setType(k)}
                className="sr-only"
              />
              {t(`type.${k}`)}
            </label>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">{t("accountTypeHint")}</p>
      </fieldset>
      )}

      <Input label={t("faculty")} name="faculty" defaultValue={initial.faculty} required hint={t("facultyHint")} error={fieldErr("faculty")} />

      {type === "student" ? (
        <Select
          label={t("graduationYear")}
          name="graduationYear"
          defaultValue={initial.graduationYear ? String(initial.graduationYear) : ""}
          placeholder={t("chooseYear")}
          options={years.map((y) => ({ value: y, label: y }))}
          error={fieldErr("graduationYear")}
        />
      ) : (
        <input type="hidden" name="graduationYear" value="" />
      )}

      <Textarea label={t("bio")} name="bio" defaultValue={initial.bio} max={280} rows={3} hint={t("bioHint")} error={fieldErr("bio")} />

      <Button type="submit" size="lg" loading={pending} className="w-full">
        {mode === "edit" ? t("save") : t("submit")}
      </Button>
    </form>
  );
}
