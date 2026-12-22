import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { GraduationCap, Lock } from "lucide-react";
import { requireMember } from "@/server/viewer";
import { getProfileByHandle } from "@/server/people";
import { getFeed } from "@/server/feed";
import { FeedList } from "@/components/feed/feed-list";
import { ProfileActions } from "@/components/people/profile-actions";
import { Avatar, EmptyState, RoleBadge } from "@/components/ui/misc";

export async function generateMetadata({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  return { title: `@${handle}` };
}

export default async function ProfilePage({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(handle)) notFound();
  const v = await requireMember();
  const p = await getProfileByHandle(v.user.id, handle, v.campus.settings.connectionRetryDays);
  if (!p) notFound();
  const t = await getTranslations("profile");
  const feed = p.full ? await getFeed(v.user.id, v.campus.id, null, p.id) : null;
  const rel = p.relation;
  return (
    <div className="mx-auto max-w-[680px] pb-10">
      <div className="relative h-36 overflow-hidden bg-primary md:mt-6 md:h-48 md:rounded-lg">
        {p.coverUrl ? (
          <Image src={p.coverUrl} alt="" fill className="object-cover" priority unoptimized />
        ) : (
          <svg className="absolute inset-0 size-full text-primary-foreground/15" aria-hidden preserveAspectRatio="none" viewBox="0 0 400 120">
            <path d="M0 120 L200 20 L400 120" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d="M40 120 L200 44 L360 120" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d="M80 120 L200 68 L320 120" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        )}
      </div>
      <div className="px-4 md:px-2">
        <div className="-mt-12 flex items-end justify-between gap-3">
          <div className="rounded-full border-4 border-background">
            <Avatar src={p.avatarUrl} name={p.name} size={104} />
          </div>
          <div className="pb-1">
            <ProfileActions
              userId={p.id}
              handle={p.handle}
              name={p.name}
              self={rel.self}
              connection={rel.connection}
              retryAt={rel.retryAt?.toISOString() ?? null}
              muted={rel.muted}
              blockedByMe={rel.blockedByMe}
            />
          </div>
        </div>
        <div className="mt-3">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">{p.name}</h1>
            {p.accountType !== "student" && p.roleVerified && <RoleBadge kind={p.accountType} />}
            {p.organizer && <RoleBadge kind="organizer" />}
            {p.isAdmin && <RoleBadge kind="admin" />}
          </div>
          <p className="text-muted-foreground">
            <bdi className="bidi-isolate">@{p.handle}</bdi>
          </p>
          {p.bio && (
            <p dir="auto" className="mt-3 whitespace-pre-wrap leading-relaxed">
              {p.bio}
            </p>
          )}
          {(p.faculty || p.graduationYear) && (
            <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
              <GraduationCap className="size-4" aria-hidden />
              {[p.faculty, p.graduationYear ? t("classOf", { year: p.graduationYear }) : null].filter(Boolean).join("، ")}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            {p.full ? (
              <Link href={`/u/${p.handle}/connections`} className="hover:underline">
                <strong className="font-semibold tabular-nums">{p.connectionCount}</strong> <span className="text-muted-foreground">{t("connections", { count: p.connectionCount })}</span>
              </Link>
            ) : (
              <span>
                <strong className="font-semibold tabular-nums">{p.connectionCount}</strong> <span className="text-muted-foreground">{t("connections", { count: p.connectionCount })}</span>
              </span>
            )}
            {p.full && (
              <span>
                <strong className="font-semibold tabular-nums">{p.postCount}</strong> <span className="text-muted-foreground">{t("posts", { count: p.postCount })}</span>
              </span>
            )}
          </div>
          {p.mutuals.length > 0 && (
            <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
              <div className="flex -space-x-2 rtl:space-x-reverse">
                {p.mutuals.slice(0, 3).map((m) => (
                  <span key={m.id} className="rounded-full ring-2 ring-background">
                    <Avatar src={m.avatarUrl} name={m.name} size={24} />
                  </span>
                ))}
              </div>
              {t("mutualsLine", { name: p.mutuals[0].name, count: p.mutuals.length - 1 })}
            </div>
          )}
        </div>
        <div className="mt-8">
          {rel.blockedByMe ? (
            <EmptyState title={t("blockedTitle")} body={t("blockedBody")} />
          ) : !p.full ? (
            <EmptyState icon={<Lock className="size-6" aria-hidden />} title={t("privateTitle")} body={t("privateBody", { name: p.name.split(" ")[0] })} />
          ) : (
            feed && (
              <FeedList
                initial={feed.posts}
                initialCursor={feed.nextCursor}
                authorId={p.id}
                empty={<EmptyState title={rel.self ? t("noPostsSelf") : t("noPosts")} body={rel.self ? t("noPostsSelfBody") : undefined} />}
              />
            )
          )}
        </div>
      </div>
    </div>
  );
}
