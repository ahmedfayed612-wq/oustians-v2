import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getSessionUser } from "@/server/viewer";
import { VerifyForm } from "./verify-form";

export async function generateMetadata() {
  const t = await getTranslations("auth.verify");
  return { title: t("title") };
}

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await getSessionUser();
  if (user?.emailVerified) redirect("/");
  const email = sp.email ?? user?.email;
  if (!email) redirect("/auth/sign-up");
  return <VerifyForm email={email} resent={sp.resent === "1"} />;
}
