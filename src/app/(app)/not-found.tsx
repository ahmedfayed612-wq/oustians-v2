import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/ui/misc";

/** Also what you see when a shared link leads to something you may not see. */
export default async function NotFound() {
  const t = await getTranslations("notFound");
  return (
    <div className="grid min-h-[70dvh] place-items-center px-4">
      <EmptyState
        title={t("title")}
        body={t("body")}
        action={
          <Link href="/" className="mt-2 flex h-11 items-center rounded-md bg-primary px-5 font-semibold text-primary-foreground hover:bg-primary-hover">
            {t("home")}
          </Link>
        }
      />
    </div>
  );
}
