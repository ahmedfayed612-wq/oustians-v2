import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import { requireMember } from "@/server/viewer";
import { listMyGroups } from "@/server/groups";
import { GroupCard } from "@/components/groups/group-card";
import { EmptyState } from "@/components/ui/misc";

export async function generateMetadata() {
  const t = await getTranslations("groups");
  return { title: t("title") };
}

export default async function GroupsPage() {
  const v = await requireMember();
  const t = await getTranslations("groups");
  const groups = await listMyGroups(v.user.id, v.campus.settings.groupMaxInvites);
  const invites = groups.filter((g) => g.myStatus === "invited");
  const active = groups.filter((g) => g.myStatus !== "invited" && !g.archived);
  const archived = groups.filter((g) => g.myStatus !== "invited" && g.archived);
  return (
    <div className="mx-auto max-w-3xl px-4 py-4 md:px-6 md:py-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">{t("subtitle", { count: v.campus.settings.groupMaxInvites })}</p>
        </div>
        <Link href="/groups/new" className="flex h-10 shrink-0 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">
          <Plus className="size-4" aria-hidden />
          {t("create")}
        </Link>
      </div>
      {invites.length > 0 && (
        <section className="mt-6" aria-labelledby="inv-h">
          <h2 id="inv-h" className="mb-3 font-semibold">
            {t("invites", { count: invites.length })}
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            {invites.map((g) => (
              <li key={g.id}>
                <GroupCard g={g} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="mt-6">
        {active.length === 0 && invites.length === 0 ? (
          <EmptyState
            title={t("emptyTitle")}
            body={t("emptyBody")}
            action={
              <Link href="/groups/new" className="mt-2 text-sm font-semibold text-primary hover:underline">
                {t("create")}
              </Link>
            }
          />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {active.map((g) => (
              <li key={g.id}>
                <GroupCard g={g} />
              </li>
            ))}
          </ul>
        )}
      </section>
      {archived.length > 0 && (
        <details className="mt-8">
          <summary className="cursor-pointer text-sm font-semibold text-muted-foreground">{t("archivedList", { count: archived.length })}</summary>
          <ul className="mt-3 grid gap-4 sm:grid-cols-2">
            {archived.map((g) => (
              <li key={g.id}>
                <GroupCard g={g} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
