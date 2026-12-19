import { notFound } from "next/navigation";
import { requireMember } from "@/server/viewer";
import { getPost } from "@/server/feed";
import { PostCard } from "@/components/feed/post-card";
import { BackLink } from "@/components/shell/back-link";

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const v = await requireMember();
  const post = await getPost(v.user.id, id);
  if (!post) notFound();
  return (
    <div className="mx-auto max-w-[640px] px-4 py-4 md:py-8">
      <div className="mb-3">
        <BackLink />
      </div>
      <PostCard post={post} defaultOpenComments />
    </div>
  );
}
