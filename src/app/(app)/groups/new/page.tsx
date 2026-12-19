import { getTranslations } from "next-intl/server";
import { requireMember } from "@/server/viewer";
import { BackLink } from "@/components/shell/back-link";
import { NewGroupForm } from "@/components/groups/new-group-form";

export default async function NewGroupPage() {
  const v = await requireMember();
  const t = await getTranslations("groups");
  return (
    <div className="mx-auto max-w-xl px-4 py-4 md:py-8">
      <div className="mb-6 flex items-center gap-2">
        <BackLink fallback="/groups" />
        <h1 className="text-xl font-bold">{t("newTitle")}</h1>
      </div>
      <p className="mb-6 text-muted-foreground">{t("newBody", { count: v.campus.settings.groupMaxInvites })}</p>
      <NewGroupForm />
    </div>
  );
}
