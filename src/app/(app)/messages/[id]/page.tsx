import { notFound } from "next/navigation";
import { requireMember } from "@/server/viewer";
import { conversationFor, getMessages, markSeen } from "@/server/messages";
import { getAuthors } from "@/server/feed";
import { areConnected, relationBetween } from "@/server/graph";
import { getGroup } from "@/server/groups";
import { ChatThread } from "@/components/messages/chat-thread";

export default async function ThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const v = await requireMember();
  const c = await conversationFor(v.user.id, id);
  if (!c) notFound();
  if (c.group) {
    const [page, g] = await Promise.all([getMessages(v.user.id, id), getGroup(v.user.id, c.group.id, v.campus.settings.groupMaxInvites)]);
    await markSeen(v.user.id, id);
    if (!g) notFound();
    return (
      <ChatThread
        key={id}
        conversationId={id}
        group={{ id: g.id, title: g.title, members: g.members.filter((m) => m.status === "active") }}
        initial={page.messages}
        hasMore={page.hasMore}
        muted={c.muted}
        canSend={!g.archived}
      />
    );
  }
  const [page, authors, connected, rel] = await Promise.all([
    getMessages(v.user.id, id),
    getAuthors([c.other]),
    areConnected(v.user.id, c.other),
    relationBetween(v.user.id, c.other),
  ]);
  await markSeen(v.user.id, id);
  const other = authors.get(c.other);
  if (!other) notFound();
  return (
    <ChatThread
      key={id}
      conversationId={id}
      other={other}
      initial={page.messages}
      hasMore={page.hasMore}
      muted={c.muted}
      canSend={connected && !rel.blockedByMe && !rel.blockedMe}
    />
  );
}
