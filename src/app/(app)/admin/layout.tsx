import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/server/viewer";
import { adminCounts } from "@/actions/admin";
import { AdminTabs } from "@/components/admin/admin-tabs";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const t = await getTranslations("admin");
  const counts = await adminCounts();
  return (
    <div className="mx-auto max-w-5xl px-4 py-6 md:px-8">
      <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>
      <AdminTabs counts={counts} />
      <div className="mt-6">{children}</div>
    </div>
  );
}
