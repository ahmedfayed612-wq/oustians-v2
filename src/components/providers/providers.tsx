"use client";

import { ThemeProvider } from "next-themes";
import { MotionConfig } from "motion/react";
import { Toaster } from "@/components/ui/toast";
import { ServiceWorkerRegister } from "./sw-register";

export function Providers({ children, nonce }: { children: React.ReactNode; nonce?: string }) {
  return (
    <ThemeProvider nonce={nonce} attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      {/* Rich motion everywhere (D-15); "user" honours prefers-reduced-motion. */}
      <MotionConfig reducedMotion="user" transition={{ type: "spring", stiffness: 420, damping: 32 }}>
        {children}
        <Toaster />
        <ServiceWorkerRegister />
      </MotionConfig>
    </ThemeProvider>
  );
}
