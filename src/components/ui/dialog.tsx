"use client";

import { Dialog as D, DropdownMenu as M } from "radix-ui";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/**
 * Bottom sheet on phones, centred dialog from md up. Radix handles focus
 * trapping, Escape and scroll lock; Motion handles the spring.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
  wide,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
  wide?: boolean;
}) {
  const t = useTranslations("common");
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <D.Portal forceMount>
            <D.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-50 bg-black/45"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              />
            </D.Overlay>
            <D.Content asChild forceMount aria-describedby={description ? undefined : undefined}>
              <motion.div
                initial={{ y: "100%", opacity: 0.6 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: "100%", opacity: 0, transition: { duration: 0.2 } }}
                transition={{ type: "spring", stiffness: 380, damping: 36 }}
                className={cn(
                  "fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col rounded-t-[20px] bg-card shadow-lg outline-none",
                  "md:inset-x-auto md:bottom-auto md:start-1/2 md:top-1/2 md:w-full md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-lg rtl:md:translate-x-1/2",
                  wide ? "md:max-w-2xl" : "md:max-w-lg",
                  className,
                )}
              >
                <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-border md:hidden" aria-hidden />
                <div className="flex items-start gap-3 px-5 pb-2 pt-4">
                  <div className="flex-1">
                    <D.Title className="text-lg font-semibold">{title}</D.Title>
                    {description ? (
                      <D.Description className="mt-1 text-sm text-muted-foreground">{description}</D.Description>
                    ) : (
                      <D.Description className="sr-only">{title}</D.Description>
                    )}
                  </div>
                  <D.Close className="-me-2 grid size-9 place-items-center rounded-full hover:bg-secondary" aria-label={t("close")}>
                    <X className="size-5" aria-hidden />
                  </D.Close>
                </div>
                <div className="overflow-y-auto px-5 pb-[max(env(safe-area-inset-bottom),1.25rem)]">{children}</div>
              </motion.div>
            </D.Content>
          </D.Portal>
        )}
      </AnimatePresence>
    </D.Root>
  );
}

export const Menu = M.Root;
export const MenuTrigger = M.Trigger;

export function MenuContent({ children, align = "end" }: { children: React.ReactNode; align?: "start" | "end" }) {
  return (
    <M.Portal>
      <M.Content
        align={align}
        sideOffset={6}
        className="z-50 min-w-48 overflow-hidden rounded-md border border-border bg-card p-1 shadow-lg data-[state=open]:animate-in"
      >
        {children}
      </M.Content>
    </M.Portal>
  );
}

export function MenuItem({
  children,
  onSelect,
  destructive,
  icon,
}: {
  children: React.ReactNode;
  onSelect: () => void;
  destructive?: boolean;
  icon?: React.ReactNode;
}) {
  return (
    <M.Item
      onSelect={onSelect}
      className={cn(
        "flex cursor-pointer select-none items-center gap-2.5 rounded-sm px-3 py-2.5 text-sm outline-none data-[highlighted]:bg-secondary",
        destructive && "text-destructive",
      )}
    >
      {icon}
      {children}
    </M.Item>
  );
}
