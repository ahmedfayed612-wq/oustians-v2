import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireMember } from "@/server/viewer";
import { getProfileByHandle, listConnections } from "@/server/people";
import { Avatar, EmptyState, VerifiedTick } from "@/components/ui/misc";
import { BackLink } from "@/components/shell/back-link";

export default async function ConnectionsPage({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(handle)) notFound();
  const v = await requireMember();
  const p = await getProfileByHandle(v.user.id, handle, v.campus.settings.connectionRetryDays);
  if (!p || !p.full) notFound();
  const t = await getTranslations("profile");
  const list = await listConnections(v.user.id, p.id);
  return (
    <div className="mx-auto max-w-[640px] px-4 py-4 md:py-8">
      <div className="mb-4 flex items-center gap-2">
        <BackLink fallback={`/u/${p.handle}`} />
        <h1 className="text-xl font-bold">{t("connectionsOf", { name: p.name })}</h1>
      </div>
      {list.length === 0 ? (
        <EmptyState title={t("noConnections")} />
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-card">
          {list.map((a) => (
            <li key={a.id}>
              <Link href={`/u/${a.handle}`} className="flex items-center gap-3 p-3 hover:bg-secondary">
                <Avatar src={a.avatarUrl} name={a.name} size={44} />
                <span className="min-w-0">
                  <span className="flex items-center gap-1 font-semibold">
                    <span className="truncate">{a.name}</span>
                    {a.verified && <VerifiedTick />}
                  </span>
                  <bdi className="bidi-isolate block truncate text-sm text-muted-foreground">@{a.handle}</bdi>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
