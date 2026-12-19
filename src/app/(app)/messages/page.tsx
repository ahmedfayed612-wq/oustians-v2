import { getTranslations } from "next-intl/server";
import { MessageCircle } from "lucide-react";

export default async function MessagesIndex() {
  const t = await getTranslations("chat");
  return (
    <div className="hidden flex-1 flex-col items-center justify-center gap-3 p-8 text-center md:flex">
      <span className="grid size-14 place-items-center rounded-full bg-secondary text-primary">
        <MessageCircle className="size-7" aria-hidden />
      </span>
      <p className="font-semibold">{t("pickTitle")}</p>
      <p className="max-w-xs text-sm text-muted-foreground">{t("pickBody")}</p>
    </div>
  );
}
