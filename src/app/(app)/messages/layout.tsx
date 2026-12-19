import { getTranslations } from "next-intl/server";
import { requireMember } from "@/server/viewer";
import { listConversations } from "@/server/messages";
import { ConversationList } from "@/components/messages/conversation-list";
import { MessagesFrame } from "@/components/messages/frame";

export async function generateMetadata() {
  const t = await getTranslations("chat");
  return { title: t("title") };
}

export default async function MessagesLayout({ children }: { children: React.ReactNode }) {
  const v = await requireMember();
  const t = await getTranslations("chat");
  const list = await listConversations(v.user.id);
  return (
    <MessagesFrame
      list={
        <div className="flex h-full flex-col">
          <h1 className="px-4 pb-2 pt-4 text-2xl font-bold tracking-tight md:pt-6">{t("title")}</h1>
          <div className="flex-1 overflow-y-auto px-1 pb-24 md:pb-4">
            <ConversationList initial={list} />
          </div>
        </div>
      }
    >
      {children}
    </MessagesFrame>
  );
}
