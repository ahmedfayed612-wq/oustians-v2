"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Re-checks approval every 30 s while the pending screen is open and visible. */
export function RefreshStatus() {
  const router = useRouter();
  useEffect(() => {
    const h = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 30000);
    return () => clearInterval(h);
  }, [router]);
  return null;
}
