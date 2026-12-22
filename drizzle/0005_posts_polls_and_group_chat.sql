CREATE TABLE "poll_options" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"post_id" uuid NOT NULL,
	"position" smallint NOT NULL,
	"label" text NOT NULL,
	CONSTRAINT "poll_options_post_id_key" UNIQUE("post_id","id"),
	CONSTRAINT "poll_options_max_four" CHECK ("poll_options"."position" between 0 and 3),
	CONSTRAINT "poll_options_label_len" CHECK (char_length("poll_options"."label") between 1 and 80)
);
--> statement-breakpoint
CREATE TABLE "poll_votes" (
	"post_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"option_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "poll_votes_post_id_user_id_pk" PRIMARY KEY("post_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "polls" (
	"post_id" uuid PRIMARY KEY NOT NULL,
	"ends_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "post_edits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"post_id" uuid NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "conversations" ALTER COLUMN "user_low" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "conversations" ALTER COLUMN "user_high" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "group_id" uuid;--> statement-breakpoint
ALTER TABLE "post_media" ADD COLUMN "alt" text;--> statement-breakpoint
ALTER TABLE "posts" ADD COLUMN "edited_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "poll_options" ADD CONSTRAINT "poll_options_post_id_polls_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."polls"("post_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "poll_votes" ADD CONSTRAINT "poll_votes_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "neon_auth"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "poll_votes" ADD CONSTRAINT "poll_votes_option_fk" FOREIGN KEY ("post_id","option_id") REFERENCES "public"."poll_options"("post_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "polls" ADD CONSTRAINT "polls_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post_edits" ADD CONSTRAINT "post_edits_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "poll_options_position_key" ON "poll_options" USING btree ("post_id","position");--> statement-breakpoint
CREATE INDEX "poll_votes_option_idx" ON "poll_votes" USING btree ("option_id");--> statement-breakpoint
CREATE INDEX "post_edits_post_idx" ON "post_edits" USING btree ("post_id","created_at");--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_group_id_presentation_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."presentation_groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "conversations_group_key" ON "conversations" USING btree ("group_id");--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_one_kind" CHECK (("conversations"."group_id" is null) = ("conversations"."user_low" is not null) and ("conversations"."group_id" is null) = ("conversations"."user_high" is not null));--> statement-breakpoint
ALTER TABLE "post_media" ADD CONSTRAINT "post_media_alt_len" CHECK (char_length("post_media"."alt") <= 500);--> statement-breakpoint
-- Every presentation group has one chat, and the people in it are always the
-- owner plus the active members. Safe to call at any time.
CREATE OR REPLACE FUNCTION sync_group_chat(gid uuid) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  conv uuid;
  boss uuid;
BEGIN
  SELECT owner_id INTO boss FROM presentation_groups WHERE id = gid;
  IF NOT FOUND THEN RETURN; END IF; -- the group itself is being deleted
  INSERT INTO conversations (group_id) VALUES (gid) ON CONFLICT (group_id) DO NOTHING;
  SELECT id INTO conv FROM conversations WHERE group_id = gid;
  -- The join leaves out an account that is being deleted right now.
  INSERT INTO conversation_members (conversation_id, user_id)
    SELECT conv, u.id FROM neon_auth."user" u
    WHERE u.id = boss
      OR EXISTS (SELECT 1 FROM presentation_group_members m WHERE m.group_id = gid AND m.user_id = u.id AND m.status = 'active')
    ON CONFLICT DO NOTHING;
  DELETE FROM conversation_members cm
    WHERE cm.conversation_id = conv AND cm.user_id <> boss
      AND NOT EXISTS (SELECT 1 FROM presentation_group_members m WHERE m.group_id = gid AND m.user_id = cm.user_id AND m.status = 'active');
END $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION group_chat_after_group() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM sync_group_chat(NEW.id);
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION group_chat_after_member() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM sync_group_chat(CASE WHEN TG_OP = 'DELETE' THEN OLD.group_id ELSE NEW.group_id END);
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER group_chat_after_group AFTER INSERT OR UPDATE OF owner_id ON presentation_groups
  FOR EACH ROW EXECUTE FUNCTION group_chat_after_group();
--> statement-breakpoint
CREATE TRIGGER group_chat_after_member AFTER INSERT OR DELETE OR UPDATE OF status ON presentation_group_members
  FOR EACH ROW EXECUTE FUNCTION group_chat_after_member();
--> statement-breakpoint
SELECT sync_group_chat(id) FROM presentation_groups;
--> statement-breakpoint
-- Search inside posts and events, with Arabic spelling variants folded (see 0003).
CREATE INDEX posts_body_folded_trgm ON posts USING gin (fold_name(body) gin_trgm_ops) WHERE deleted_at IS NULL AND hidden_at IS NULL;
--> statement-breakpoint
CREATE INDEX events_text_folded_trgm ON events USING gin (fold_name(title || ' ' || place || ' ' || description) gin_trgm_ops);
