-- An invented campus of 4,000 people after a few busy weeks. Only for an empty
-- copy made for a load test: it needs the migrations and a neon_auth."user" table.
\set ON_ERROR_STOP on
DO $$ BEGIN
  IF current_database() NOT LIKE '%load%' THEN RAISE EXCEPTION 'The database name must contain "load". Refusing to fill %', current_database(); END IF;
  IF EXISTS (SELECT 1 FROM profiles) THEN RAISE EXCEPTION 'This database already has people in it'; END IF;
END $$;
SELECT setseed(0.42);
-- A steady id for each invented thing, in the shape of a random UUID.
CREATE FUNCTION pg_temp.vid(t text) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT overlay(overlay(md5(t) placing '4' from 13) placing '8' from 17)::uuid $$;
SET synchronous_commit = off;
SET session_replication_role = replica; -- counters are filled in below instead of by triggers

CREATE TEMP TABLE u AS SELECT i, pg_temp.vid('u' || i) AS id FROM generate_series(0, 3999) i;
CREATE UNIQUE INDEX ON u (i);
INSERT INTO neon_auth."user" (id, name, email, "emailVerified", "createdAt")
  SELECT id, 'Student ' || i, 'student' || i || '@load.test', true, now() - interval '40 days' FROM u;
INSERT INTO profiles (user_id, campus_id, handle, display_name, avatar_key, faculty, graduation_year, bio, status, approved_at, is_private, onboarding_dismissed_at)
  SELECT id, (SELECT id FROM campuses LIMIT 1), 'student_' || i, 'Student ' || i, CASE WHEN i % 3 > 0 THEN 'avatar/' || id || '/' || id || '.webp' END,
    (ARRAY['engineering','medicine','pharmacy','business','arts','science'])[1 + i % 6], 2027 + i % 5, 'Hello', 'approved',
    now() - random() * interval '40 days', i % 10 = 0, CASE WHEN i % 4 > 0 THEN now() END FROM u;

-- About 40 connections each, mostly near you.
INSERT INTO connections (user_low, user_high, requester_id, status, responded_at)
  SELECT least(a.id, b.id), greatest(a.id, b.id), a.id, CASE WHEN random() < 0.92 THEN 'accepted' ELSE 'pending' END::connection_status, now()
  FROM (SELECT i, (i + 1 + floor(power(random(), 3) * 1500)::int) % 4000 AS j FROM u, generate_series(1, 22)) e
  JOIN u a ON a.i = e.i JOIN u b ON b.i = e.j WHERE a.i <> b.i ON CONFLICT DO NOTHING;
INSERT INTO blocks SELECT a.id, b.id FROM (SELECT DISTINCT floor(random() * 4000)::int x, floor(random() * 4000)::int y FROM generate_series(1, 300)) s JOIN u a ON a.i = x JOIN u b ON b.i = y WHERE x <> y;

-- 500 posts a day for 30 days.
CREATE TEMP TABLE p AS SELECT n, pg_temp.vid('p' || n) AS id, floor(power(random(), 1.7) * 4000)::int AS a, now() - (n / 500.0) * interval '1 day' AS at FROM generate_series(1, 15000) n;
CREATE UNIQUE INDEX ON p (n);
INSERT INTO posts (id, campus_id, author_id, body, created_at)
  SELECT p.id, (SELECT id FROM campuses LIMIT 1), u.id, 'Post ' || n || ' ' || repeat('something about campus life ', 1 + n % 8), at FROM p JOIN u ON u.i = p.a;
INSERT INTO post_media (post_id, storage_key, width, height, blur_data_url, position)
  SELECT p.id, 'post/' || p.id || '/' || k || '.webp', 1600, 1200, 'data:image/webp;base64,' || repeat('A', 160), k FROM p, generate_series(0, 1) k WHERE n % 3 = 0;
INSERT INTO polls SELECT id, at + interval '3 days' FROM p WHERE n % 25 = 0;
INSERT INTO poll_options (id, post_id, position, label) SELECT pg_temp.vid('o' || n || k), id, k, 'Option ' || k FROM p, generate_series(0, 2) k WHERE n % 25 = 0;
INSERT INTO poll_votes (post_id, user_id, option_id)
  SELECT p.id, u.id, pg_temp.vid('o' || n || floor(random() * 3)::int) FROM (SELECT (1 + floor(random() * 600)::int) * 25 AS pn, floor(random() * 4000)::int ui FROM generate_series(1, 20000)) s
  JOIN p ON p.n = s.pn JOIN u ON u.i = s.ui ON CONFLICT DO NOTHING;
INSERT INTO reactions (user_id, target_type, target_id, kind, created_at)
  SELECT u.id, 'post', p.id, (ARRAY['fire','insight','same','talk'])[1 + pn % 4]::reaction_kind, p.at + (now() - p.at) * random()
  FROM (SELECT 1 + floor(random() * 15000)::int pn, floor(random() * 4000)::int ui FROM generate_series(1, 150000)) s JOIN p ON p.n = s.pn JOIN u ON u.i = s.ui ON CONFLICT DO NOTHING;
INSERT INTO comments (post_id, author_id, body, created_at)
  SELECT p.id, u.id, 'Nice one', p.at + (now() - p.at) * random()
  FROM (SELECT 1 + floor(random() * 15000)::int pn, floor(random() * 4000)::int ui FROM generate_series(1, 60000)) s JOIN p ON p.n = s.pn JOIN u ON u.i = s.ui;
INSERT INTO post_views (post_id, viewer_id, first_seen_at)
  SELECT p.id, u.id, p.at + (now() - p.at) * random()
  FROM (SELECT 1 + floor(random() * 15000)::int pn, floor(random() * 4000)::int ui FROM generate_series(1, 600000)) s JOIN p ON p.n = s.pn JOIN u ON u.i = s.ui ON CONFLICT DO NOTHING;
UPDATE posts SET reaction_count = (SELECT count(*) FROM reactions r WHERE r.target_type = 'post' AND r.target_id = posts.id), comment_count = (SELECT count(*) FROM comments c WHERE c.post_id = posts.id);

-- 600 project groups of 5, each with a chat; a chat for one connection in eight; 300,000 messages.
INSERT INTO presentation_groups (id, campus_id, owner_id, subject, title) SELECT pg_temp.vid('g' || g), (SELECT id FROM campuses LIMIT 1), u.id, 'Subject', 'Project ' || g FROM generate_series(1, 600) g JOIN u ON u.i = g * 5;
INSERT INTO presentation_group_members (group_id, user_id, status) SELECT pg_temp.vid('g' || g), u.id, CASE WHEN k = 4 THEN 'invited' ELSE 'active' END::group_member_status FROM generate_series(1, 600) g, generate_series(0, 4) k JOIN u ON true WHERE u.i = g * 5 + k;
INSERT INTO conversations (id, group_id) SELECT pg_temp.vid('cg' || g), pg_temp.vid('g' || g) FROM generate_series(1, 600) g;
INSERT INTO conversations (user_low, user_high) SELECT user_low, user_high FROM connections WHERE status = 'accepted' AND random() < 0.125;
INSERT INTO conversation_members (conversation_id, user_id)
  SELECT id, user_low FROM conversations WHERE group_id IS NULL UNION ALL SELECT id, user_high FROM conversations WHERE group_id IS NULL
  UNION ALL SELECT c.id, m.user_id FROM conversations c JOIN presentation_group_members m ON m.group_id = c.group_id AND m.status = 'active';
CREATE TEMP TABLE c AS SELECT row_number() OVER () - 1 AS n, id FROM conversations;
CREATE UNIQUE INDEX ON c (n);
CREATE TEMP TABLE cm AS SELECT conversation_id, array_agg(user_id) AS who FROM conversation_members GROUP BY 1;
INSERT INTO messages (id, conversation_id, sender_id, body, created_at)
  SELECT gen_random_uuid(), c.id, who[1 + floor(random() * cardinality(who))::int], 'Message number ' || s.n, now() - s.age * interval '30 days'
  FROM (SELECT n, floor(power(random(), 1.5) * (SELECT count(*) FROM c))::int AS cn, random() AS age FROM generate_series(1, 300000) n) s JOIN c ON c.n = s.cn JOIN cm ON cm.conversation_id = c.id;
INSERT INTO message_receipts (message_id, user_id, delivered_at, seen_at)
  SELECT m.id, x.user_id, CASE WHEN m.created_at < now() - interval '1 day' OR random() < 0.7 THEN m.created_at END, CASE WHEN m.created_at < now() - interval '1 day' THEN m.created_at END
  FROM messages m JOIN conversation_members x ON x.conversation_id = m.conversation_id AND x.user_id <> m.sender_id;
UPDATE conversations SET last_message_at = (SELECT max(created_at) FROM messages m WHERE m.conversation_id = conversations.id);
UPDATE conversation_members cm SET unread_count = s.n FROM (SELECT m.conversation_id, r.user_id, count(*) n FROM message_receipts r JOIN messages m ON m.id = r.message_id WHERE r.seen_at IS NULL GROUP BY 1, 2) s
  WHERE s.conversation_id = cm.conversation_id AND s.user_id = cm.user_id;

INSERT INTO notifications (user_id, actor_id, kind, read_at, created_at)
  SELECT u.id, b.id, 'post_reaction', CASE WHEN random() < 0.9 THEN now() END, now() - random() * interval '30 days'
  FROM (SELECT floor(random() * 4000)::int x, floor(random() * 4000)::int y FROM generate_series(1, 200000)) s JOIN u ON u.i = x JOIN u b ON b.i = y;
INSERT INTO events (id, campus_id, creator_id, title, category, place, starts_at, going_count)
  SELECT pg_temp.vid('e' || n), (SELECT id FROM campuses LIMIT 1), u.id, 'Event ' || n, 'social', 'Main hall', now() + (n - 30) * interval '1 day', 60 FROM generate_series(1, 70) n JOIN u ON u.i = n * 7;
INSERT INTO event_rsvps (event_id, user_id, status) SELECT md5('e' || (1 + floor(random() * 70)::int))::uuid, u.id, 'going' FROM u, generate_series(1, 2) ON CONFLICT DO NOTHING;
INSERT INTO stories (author_id, storage_key, width, height, created_at, expires_at)
  SELECT u.id, 'story/' || u.id || '/' || k || '.webp', 1080, 1920, now() - interval '3 hours', now() + interval '21 hours' FROM u, generate_series(1, 2) k WHERE u.i % 13 = 0;
SET session_replication_role = origin;
ANALYZE;
SELECT 'people' AS what, count(*) FROM profiles UNION ALL SELECT 'posts', count(*) FROM posts UNION ALL SELECT 'connections', count(*) FROM connections UNION ALL SELECT 'messages', count(*) FROM messages
  UNION ALL SELECT 'conversations', count(*) FROM conversations UNION ALL SELECT 'post views', count(*) FROM post_views;
