-- Oustians V2: database rules that must hold even if application code is wrong.
-- Race-sensitive invariants (group capacity, RSVP capacity, counters, receipts)
-- are enforced here inside the same transaction as the write.

-- ---------------------------------------------------------------------------
-- Launch campus (OUST). Settings carry the product decisions D-05, D-06, D-12, D-14.
-- ---------------------------------------------------------------------------
INSERT INTO campuses (slug, name_en, name_ar, settings)
VALUES (
  'oust',
  'Obour University (OUST)',
  'جامعة العبور',
  '{"groupMaxInvites":10,"maxResubmissions":3,"connectionRetryDays":7,"loginMaxFailures":5,"loginLockMinutes":15,"deletionGraceDays":14}'::jsonb
)
ON CONFLICT (slug) DO NOTHING;
--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- Audit log is append-only.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION audit_log_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only' USING ERRCODE = 'insufficient_privilege';
END $$;
--> statement-breakpoint
CREATE TRIGGER audit_log_no_update BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION audit_log_append_only();
--> statement-breakpoint
CREATE TRIGGER audit_log_no_truncate BEFORE TRUNCATE ON audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION audit_log_append_only();
--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- profiles.updated_at
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION touch_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER profiles_touch BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- Comments: exactly one reply level, reply must belong to the same post.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION comments_one_level() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE parent record;
BEGIN
  IF NEW.parent_id IS NULL THEN RETURN NEW; END IF;
  SELECT post_id, parent_id INTO parent FROM comments WHERE id = NEW.parent_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'parent comment not found' USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF parent.parent_id IS NOT NULL THEN
    RAISE EXCEPTION 'replies can only be one level deep' USING ERRCODE = 'check_violation';
  END IF;
  IF parent.post_id <> NEW.post_id THEN
    RAISE EXCEPTION 'reply must belong to the same post' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER comments_one_level BEFORE INSERT OR UPDATE OF parent_id ON comments
  FOR EACH ROW EXECUTE FUNCTION comments_one_level();
--> statement-breakpoint
ALTER TABLE comments ADD CONSTRAINT comments_parent_fk
  FOREIGN KEY (parent_id) REFERENCES comments(id) ON DELETE CASCADE;
--> statement-breakpoint

-- Comment counter on posts.
CREATE OR REPLACE FUNCTION comments_count() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE posts SET comment_count = comment_count + 1 WHERE id = NEW.post_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE posts SET comment_count = greatest(comment_count - 1, 0) WHERE id = OLD.post_id;
  ELSIF TG_OP = 'UPDATE' AND OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL THEN
    UPDATE posts SET comment_count = greatest(comment_count - 1, 0) WHERE id = NEW.post_id;
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER comments_count AFTER INSERT OR DELETE OR UPDATE OF deleted_at ON comments
  FOR EACH ROW EXECUTE FUNCTION comments_count();
--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- Reaction counters (one row per user per target is the primary key).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION reactions_count() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE delta int; t reaction_target; tid uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN delta := 1; t := NEW.target_type; tid := NEW.target_id;
  ELSIF TG_OP = 'DELETE' THEN delta := -1; t := OLD.target_type; tid := OLD.target_id;
  ELSE RETURN NULL; -- kind change keeps the count
  END IF;
  IF t = 'post' THEN
    UPDATE posts SET reaction_count = greatest(reaction_count + delta, 0) WHERE id = tid;
  ELSE
    UPDATE comments SET reaction_count = greatest(reaction_count + delta, 0) WHERE id = tid;
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER reactions_count AFTER INSERT OR DELETE ON reactions
  FOR EACH ROW EXECUTE FUNCTION reactions_count();
--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- Event RSVP counters and capacity (row lock on the event).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION event_rsvps_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE ev record;
BEGIN
  SELECT id, capacity, going_count, cancelled_at INTO ev FROM events WHERE id = NEW.event_id FOR UPDATE;
  IF ev.cancelled_at IS NOT NULL THEN
    RAISE EXCEPTION 'event is cancelled' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.status = 'going'
     AND (TG_OP = 'INSERT' OR OLD.status <> 'going')
     AND ev.capacity IS NOT NULL AND ev.going_count >= ev.capacity THEN
    RAISE EXCEPTION 'event is full' USING ERRCODE = 'check_violation', HINT = 'event_full';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER event_rsvps_guard BEFORE INSERT OR UPDATE ON event_rsvps
  FOR EACH ROW EXECUTE FUNCTION event_rsvps_guard();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION event_rsvps_count() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    UPDATE events SET
      going_count = going_count - (OLD.status = 'going')::int,
      interested_count = interested_count - (OLD.status = 'interested')::int
    WHERE id = OLD.event_id;
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    UPDATE events SET
      going_count = going_count + (NEW.status = 'going')::int,
      interested_count = interested_count + (NEW.status = 'interested')::int
    WHERE id = NEW.event_id;
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER event_rsvps_count AFTER INSERT OR UPDATE OR DELETE ON event_rsvps
  FOR EACH ROW EXECUTE FUNCTION event_rsvps_count();
--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- Presentation group capacity: owner + campus.settings.groupMaxInvites.
-- Locks the group row so simultaneous invites/accepts cannot overfill.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION group_members_capacity() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE g record; max_invites int; taken int;
BEGIN
  IF NEW.status NOT IN ('invited', 'active') THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.status IN ('invited', 'active') THEN RETURN NEW; END IF;
  SELECT pg.id, pg.owner_id, pg.archived_at, (c.settings->>'groupMaxInvites')::int AS max_inv
    INTO g FROM presentation_groups pg JOIN campuses c ON c.id = pg.campus_id
    WHERE pg.id = NEW.group_id FOR UPDATE OF pg;
  IF g.archived_at IS NOT NULL THEN
    RAISE EXCEPTION 'group is archived' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.user_id = g.owner_id THEN RETURN NEW; END IF;
  max_invites := coalesce(g.max_inv, 10);
  SELECT count(*) INTO taken FROM presentation_group_members
    WHERE group_id = NEW.group_id AND user_id <> g.owner_id AND user_id <> NEW.user_id
      AND status IN ('invited', 'active');
  IF taken >= max_invites THEN
    RAISE EXCEPTION 'group is full' USING ERRCODE = 'check_violation', HINT = 'group_full';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER group_members_capacity BEFORE INSERT OR UPDATE OF status ON presentation_group_members
  FOR EACH ROW EXECUTE FUNCTION group_members_capacity();
--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- Messages: receipts row for the recipient, unread counter, conversation order.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION messages_after_insert() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO message_receipts (message_id, user_id)
    SELECT NEW.id, cm.user_id FROM conversation_members cm
    WHERE cm.conversation_id = NEW.conversation_id AND cm.user_id <> NEW.sender_id;
  UPDATE conversation_members SET unread_count = unread_count + 1
    WHERE conversation_id = NEW.conversation_id AND user_id <> NEW.sender_id;
  UPDATE conversations SET last_message_at = NEW.created_at WHERE id = NEW.conversation_id;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER messages_after_insert AFTER INSERT ON messages
  FOR EACH ROW EXECUTE FUNCTION messages_after_insert();
--> statement-breakpoint
ALTER TABLE messages ADD CONSTRAINT messages_reply_fk
  FOREIGN KEY (reply_to_id) REFERENCES messages(id) ON DELETE SET NULL;
--> statement-breakpoint

-- Case-insensitive, accent-tolerant people search (Arabic and English).
CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
CREATE INDEX profiles_search_trgm ON profiles
  USING gin ((coalesce(display_name, '') || ' ' || coalesce(handle, '') || ' ' || coalesce(faculty, '')) gin_trgm_ops);
