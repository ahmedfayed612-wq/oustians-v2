CREATE TABLE "post_stats" (
	"post_id" uuid PRIMARY KEY NOT NULL,
	"engaged" integer NOT NULL,
	"views" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "post_stats_runs" (
	"campus_id" uuid PRIMARY KEY NOT NULL,
	"counted_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
-- These three were sorted "nulls last", which no query asks for, so they never helped with ordering.
DROP INDEX "notifications_user_idx";--> statement-breakpoint
DROP INDEX "posts_feed_idx";--> statement-breakpoint
DROP INDEX "posts_author_idx";--> statement-breakpoint
ALTER TABLE "post_stats" ADD CONSTRAINT "post_stats_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post_stats_runs" ADD CONSTRAINT "post_stats_runs_campus_id_campuses_id_fk" FOREIGN KEY ("campus_id") REFERENCES "public"."campuses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "message_receipts_undelivered_idx" ON "message_receipts" USING btree ("user_id") WHERE "message_receipts"."delivered_at" is null;--> statement-breakpoint
CREATE INDEX "notifications_unread_idx" ON "notifications" USING btree ("user_id") WHERE "notifications"."read_at" is null;--> statement-breakpoint
CREATE INDEX "posts_pinned_idx" ON "posts" USING btree ("campus_id","pinned_until") WHERE "posts"."pinned_until" is not null;--> statement-breakpoint
CREATE INDEX "notifications_user_idx" ON "notifications" USING btree ("user_id","created_at" DESC NULLS FIRST);--> statement-breakpoint
CREATE INDEX "posts_feed_idx" ON "posts" USING btree ("campus_id","created_at" DESC NULLS FIRST,"id" DESC NULLS FIRST);--> statement-breakpoint
CREATE INDEX "posts_author_idx" ON "posts" USING btree ("author_id","created_at" DESC NULLS FIRST);
--> statement-breakpoint
-- Live updates: the database says when something changed, so no server has to keep
-- asking. A message on channel "oustians_live" is "kind|conversation|user,user,..."
-- where kind is n (unread counts), m (new message) or c (receipt, edit, reaction).
-- Only ids are sent, never text. See src/server/live.ts.
CREATE OR REPLACE FUNCTION live_tell(kind text, conv uuid) RETURNS void LANGUAGE sql AS $$
  -- In groups of 100, far below the 8000-byte limit of one message.
  SELECT pg_notify('oustians_live', kind || '|' || conv || '|' || string_agg(user_id::text, ','))
  FROM (SELECT user_id, (row_number() OVER () - 1) / 100 AS part FROM conversation_members WHERE conversation_id = conv) m
  GROUP BY part
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION live_counts() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_notify('oustians_live', 'n||' || CASE WHEN TG_OP = 'DELETE' THEN OLD.user_id ELSE NEW.user_id END);
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER live_notifications_new AFTER INSERT OR DELETE ON notifications
  FOR EACH ROW EXECUTE FUNCTION live_counts();
--> statement-breakpoint
CREATE TRIGGER live_notifications_read AFTER UPDATE OF read_at ON notifications
  FOR EACH ROW WHEN (OLD.read_at IS DISTINCT FROM NEW.read_at) EXECUTE FUNCTION live_counts();
--> statement-breakpoint
CREATE TRIGGER live_unread AFTER UPDATE OF unread_count, muted_at ON conversation_members
  FOR EACH ROW WHEN (OLD.unread_count IS DISTINCT FROM NEW.unread_count OR OLD.muted_at IS DISTINCT FROM NEW.muted_at) EXECUTE FUNCTION live_counts();
--> statement-breakpoint
CREATE TRIGGER live_members AFTER INSERT OR DELETE ON conversation_members
  FOR EACH ROW EXECUTE FUNCTION live_counts();
--> statement-breakpoint
CREATE TRIGGER live_group_invites AFTER INSERT OR DELETE OR UPDATE OF status ON presentation_group_members
  FOR EACH ROW EXECUTE FUNCTION live_counts();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION live_message() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM live_tell(CASE WHEN TG_OP = 'INSERT' THEN 'm' ELSE 'c' END, NEW.conversation_id);
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER live_message_new AFTER INSERT ON messages
  FOR EACH ROW EXECUTE FUNCTION live_message();
--> statement-breakpoint
CREATE TRIGGER live_message_changed AFTER UPDATE OF body, edited_at, deleted_for_all_at ON messages
  FOR EACH ROW EXECUTE FUNCTION live_message();
--> statement-breakpoint
-- Opening a chat can mark hundreds of messages as seen: tell people once, not once each.
CREATE OR REPLACE FUNCTION live_message_details() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM live_tell('c', x.conversation_id)
    FROM (SELECT DISTINCT m.conversation_id FROM changed JOIN messages m ON m.id = changed.message_id) x;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER live_receipts AFTER UPDATE ON message_receipts
  REFERENCING NEW TABLE AS changed FOR EACH STATEMENT EXECUTE FUNCTION live_message_details();
--> statement-breakpoint
CREATE TRIGGER live_reactions_new AFTER INSERT ON message_reactions
  REFERENCING NEW TABLE AS changed FOR EACH STATEMENT EXECUTE FUNCTION live_message_details();
--> statement-breakpoint
CREATE TRIGGER live_reactions_changed AFTER UPDATE ON message_reactions
  REFERENCING NEW TABLE AS changed FOR EACH STATEMENT EXECUTE FUNCTION live_message_details();
--> statement-breakpoint
CREATE TRIGGER live_reactions_gone AFTER DELETE ON message_reactions
  REFERENCING OLD TABLE AS changed FOR EACH STATEMENT EXECUTE FUNCTION live_message_details();
