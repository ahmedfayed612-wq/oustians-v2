"use client";

import { forwardRef, useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

const control =
  "w-full rounded-md border border-input bg-card px-3.5 text-[15px] text-foreground placeholder:text-muted-foreground/70 " +
  "transition-[border-color,box-shadow] duration-150 outline-none " +
  "focus:border-primary focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--ring)_22%,transparent)] " +
  "aria-[invalid=true]:border-destructive disabled:opacity-60";

type FieldShellProps = {
  label: string;
  hint?: string;
  error?: string | null;
  id: string;
  children: React.ReactNode;
  counter?: React.ReactNode;
};

export function FieldShell({ label, hint, error, id, children, counter }: FieldShellProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-foreground">
          {label}
        </label>
        {counter}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type InputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  error?: string | null;
  ltr?: boolean;
};

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, className, id: idProp, ltr, type, ...rest },
  ref,
) {
  const auto = useId();
  const id = idProp ?? auto;
  const t = useTranslations("common");
  const [show, setShow] = useState(false);
  const isPassword = type === "password";
  return (
    <FieldShell label={label} hint={hint} error={error} id={id}>
      <div className="relative">
        <input
          ref={ref}
          id={id}
          type={isPassword && show ? "text" : type}
          dir={ltr ? "ltr" : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          className={cn(control, "h-12", isPassword && "pe-12", ltr && "text-start", className)}
          {...rest}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute inset-y-0 end-0 grid w-12 place-items-center text-muted-foreground hover:text-foreground"
            aria-label={show ? t("hidePassword") : t("showPassword")}
          >
            {show ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </button>
        )}
      </div>
    </FieldShell>
  );
});

type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  hint?: string;
  error?: string | null;
  max?: number;
};

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, hint, error, className, id: idProp, max, value, defaultValue, onChange, ...rest },
  ref,
) {
  const auto = useId();
  const id = idProp ?? auto;
  const [len, setLen] = useState(String(value ?? defaultValue ?? "").length);
  return (
    <FieldShell
      label={label}
      hint={hint}
      error={error}
      id={id}
      counter={
        max ? (
          <span className={cn("text-xs tabular-nums", len > max ? "text-destructive" : "text-muted-foreground")}>
            {len}/{max}
          </span>
        ) : null
      }
    >
      <textarea
        ref={ref}
        id={id}
        value={value}
        defaultValue={defaultValue}
        onChange={(e) => {
          setLen(e.target.value.length);
          onChange?.(e);
        }}
        aria-invalid={error ? true : undefined}
        className={cn(control, "min-h-28 resize-y py-3 leading-relaxed", className)}
        {...rest}
      />
    </FieldShell>
  );
});

type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  hint?: string;
  error?: string | null;
  options: { value: string; label: string }[];
  placeholder?: string;
};

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, hint, error, options, placeholder, className, id: idProp, ...rest },
  ref,
) {
  const auto = useId();
  const id = idProp ?? auto;
  return (
    <FieldShell label={label} hint={hint} error={error} id={id}>
      <select
        ref={ref}
        id={id}
        aria-invalid={error ? true : undefined}
        className={cn(control, "h-12 appearance-none bg-no-repeat pe-10", className)}
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%235b6a6e' stroke-width='2' viewBox='0 0 24 24'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
          backgroundPosition: "var(--select-caret, right 14px center)",
        }}
        {...rest}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
});
