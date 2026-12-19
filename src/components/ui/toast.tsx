"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useMounted } from "@/lib/use-mounted";
import { AnimatePresence, motion } from "motion/react";
import { CircleCheck, CircleExclamationPoint, Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

type ToastKind = "success" | "error" | "info";
type ToastItem = {
  id: number;
  kind: ToastKind;
  message: string;
  /** Undo window (D-10): 5 seconds. */
  onUndo?: () => void;
  duration: number;
};

let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function push(kind: ToastKind, message: string, opts?: { onUndo?: () => void; duration?: number }) {
  const item: ToastItem = {
    id: nextId++,
    kind,
    message,
    onUndo: opts?.onUndo,
    duration: opts?.duration ?? (opts?.onUndo ? 5000 : 3500),
  };
  items = [...items.slice(-2), item];
  emit();
  return item.id;
}

function dismiss(id: number) {
  items = items.filter((i) => i.id !== id);
  emit();
}

export const toast = {
  success: (m: string, o?: { onUndo?: () => void }): void => void push("success", m, o),
  error: (m: string): void => void push("error", m),
  info: (m: string, o?: { onUndo?: () => void }): void => void push("info", m, o),
  dismiss,
};

const icons = { success: CircleCheck, error: CircleExclamationPoint, info: Info };

function ToastRow({ item }: { item: ToastItem }) {
  const t = useTranslations("common");
  const Icon = icons[item.kind];
  useEffect(() => {
    const h = setTimeout(() => dismiss(item.id), item.duration);
    return () => clearTimeout(h);
  }, [item.id, item.duration]);
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12, scale: 0.98, transition: { duration: 0.15 } }}
      role={item.kind === "error" ? "alert" : "status"}
      className="pointer-events-auto relative flex w-full max-w-md items-center gap-3 overflow-hidden rounded-md bg-inverse px-4 py-3 text-inverse-foreground shadow-lg"
    >
      <Icon
        aria-hidden
        className={cn(
          "size-5 shrink-0",
          item.kind === "success" && "text-[#5cc28f]",
          item.kind === "error" && "text-[#f2918a]",
          item.kind === "info" && "text-[#62b8c4]",
        )}
      />
      <p className="flex-1 text-sm font-medium">{item.message}</p>
      {item.onUndo && (
        <button
          type="button"
          onClick={() => {
            item.onUndo?.();
            dismiss(item.id);
          }}
          className="rounded-sm px-2 py-1 text-sm font-semibold text-[#62b8c4] hover:bg-white/10"
        >
          {t("undo")}
        </button>
      )}
      {item.onUndo && (
        <motion.span
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-0.5 origin-[var(--origin)] bg-[#62b8c4]/70 [--origin:left] rtl:[--origin:right]"
          initial={{ scaleX: 1 }}
          animate={{ scaleX: 0 }}
          transition={{ duration: item.duration / 1000, ease: "linear" }}
        />
      )}
    </motion.li>
  );
}

export function Toaster() {
  const list = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => items,
    () => items,
  );
  const mounted = useMounted();
  if (!mounted) return null;
  return (
    <ol
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+84px)] z-[100] flex flex-col items-center gap-2 px-4 md:bottom-6"
    >
      <AnimatePresence initial={false}>
        {list.map((i) => (
          <ToastRow key={i.id} item={i} />
        ))}
      </AnimatePresence>
    </ol>
  );
}
