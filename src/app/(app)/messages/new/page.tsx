import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireMember } from "@/server/viewer";
import { openConversation } from "@/server/messages";
import { areConnected } from "@/server/graph";

export default async function NewConversation({ searchParams }: { searchParams: Promise<{ to?: string }> }) {
  const v = await requireMember();
  const to = (await searchParams).to ?? "";
  if (!/^[0-9a-f-]{36}$/.test(to)) notFound();
  if (!(await areConnected(v.user.id, to))) {
    const t = await getTranslations("chat");
    return <p className="m-auto p-8 text-center text-muted-foreground">{t("notConnected")}</p>;
  }
  const id = await openConversation(v.user.id, to);
  if (!id) notFound();
  redirect(`/messages/${id}`);
}
