"use client";

import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** Two panes on desktop; on phones the list and the thread take turns. */
export function MessagesFrame({ list, children }: { list: React.ReactNode; children: React.ReactNode }) {
  const pathname = usePathname();
  const inThread = pathname !== "/messages";
  return (
    <div className="mx-auto flex h-[100dvh] max-w-6xl md:h-dvh md:gap-0 md:px-4 md:py-4">
      <aside className={cn("w-full shrink-0 md:block md:w-[340px] md:rounded-s-lg md:border md:border-border md:bg-card", inThread && "hidden")}>{list}</aside>
      <section className={cn("min-w-0 flex-1 md:flex md:rounded-e-lg md:border md:border-s-0 md:border-border md:bg-card", !inThread && "hidden")}>{children}</section>
    </div>
  );
}
