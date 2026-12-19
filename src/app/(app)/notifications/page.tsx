import { getTranslations } from "next-intl/server";
import { requireMember } from "@/server/viewer";
import { listNotifications, markAllRead } from "@/server/notifications";
import { NotificationList } from "@/components/settings/notification-list";

export async function generateMetadata() {
  const t = await getTranslations("notifications");
  return { title: t("title") };
}

export default async function NotificationsPage() {
  const v = await requireMember();
  const t = await getTranslations("notifications");
  const page = await listNotifications(v.user.id);
  // Opening the page clears the badge; unread rows keep their highlight for this visit.
  await markAllRead(v.user.id);
  return (
    <div className="mx-auto max-w-[640px] px-2 py-4 md:py-8">
      <h1 className="mb-4 px-3 text-2xl font-bold tracking-tight">{t("title")}</h1>
      <NotificationList initial={page.items} hasMore={page.hasMore} />
    </div>
  );
}
