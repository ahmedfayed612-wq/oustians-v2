import { requireMember } from "@/server/viewer";
import { signedUrl } from "@/server/storage";
import { unreadCounts } from "@/server/counts";
import { AppShell } from "@/components/shell/app-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const v = await requireMember();
  const [avatarUrl, counts] = await Promise.all([signedUrl(v.profile.avatarKey, 3600), unreadCounts(v.user.id)]);
  return (
    <AppShell
      me={{
        id: v.user.id,
        name: v.profile.displayName ?? v.user.name,
        handle: v.profile.handle ?? "",
        avatarUrl,
        isAdmin: v.profile.isAdmin,
      }}
      counts={counts}
    >
      {children}
    </AppShell>
  );
}
