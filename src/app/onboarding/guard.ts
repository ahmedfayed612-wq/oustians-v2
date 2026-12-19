import "server-only";
import { redirect } from "next/navigation";
import { gatePathFor, getViewer, type Viewer } from "@/server/viewer";

/** Keeps each onboarding screen for the people it belongs to. */
export async function onboardingGuard(path: string): Promise<Viewer> {
  const v = await getViewer();
  const gate = gatePathFor(v);
  if (!v) redirect("/auth/sign-in");
  if (gate !== path) redirect(gate ?? "/");
  return v;
}
