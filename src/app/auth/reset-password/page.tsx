import { redirect } from "next/navigation";
import { ResetForm } from "./reset-form";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { email } = await searchParams;
  if (!email) redirect("/auth/forgot-password");
  return <ResetForm email={email} />;
}
