import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/server/viewer";
import { Welcome } from "@/components/welcome/welcome";

export const metadata: Metadata = { alternates: { canonical: "/welcome" } };

/** The front door for people who are not signed in. Members go straight to their feed. */
export default async function WelcomePage() {
  if (await getSessionUser()) redirect("/");
  return <Welcome />;
}
