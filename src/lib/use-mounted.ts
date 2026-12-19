"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};
/** False during SSR and hydration, true afterwards. No effect, no extra render. */
export function useMounted() {
  return useSyncExternalStore(noop, () => true, () => false);
}
