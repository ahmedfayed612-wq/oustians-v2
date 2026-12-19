"use client";

import { useId } from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

export function Switch({
  label,
  checked,
  onChange,
  disabled,
  description,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  description?: string;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-3">
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 disabled:opacity-50",
          checked ? "bg-primary" : "bg-input",
        )}
      >
        <motion.span
          layout
          transition={{ type: "spring", stiffness: 600, damping: 32 }}
          className={cn("size-5 rounded-full bg-card shadow-sm", checked ? "ms-auto" : "me-auto")}
        />
      </button>
      <label htmlFor={id} className="cursor-pointer select-none">
        <span className="block">{label}</span>
        {description && <span className="block text-sm text-muted-foreground">{description}</span>}
      </label>
    </div>
  );
}
