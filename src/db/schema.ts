/**
 * Oustians V2 database schema (Lakebase Postgres on Neon).
 *
 * Source of truth for tables and generated TypeScript types. Triggers,
 * functions and the append-only audit guard live in hand-written SQL
 * migrations next to the generated ones (see drizzle/).
 *
 * Users and sessions live in the `neon_auth` schema managed by Neon Auth.
 * Every app row that belongs to a person references neon_auth."user".id.
 */
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgSchema,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// Neon Auth (read-only reference; managed by Neon, never migrated by us)
// ---------------------------------------------------------------------------
const neonAuth = pgSchema("neon_auth");
export const authUsers = neonAuth.table("user", {
  id: uuid("id").primaryKey(),
  name: text("name"),
  email: text("email").notNull(),
  emailVerified: boolean("emailVerified").notNull(),
  createdAt: timestamp("createdAt", { withTimezone: true }),
});

const ts = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => ts("created_at").notNull().defaultNow();
const userRef = (name: string) =>
  uuid(name).references(() => authUsers.id, { onDelete: "cascade" });

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------
export const accountType = pgEnum("account_type", ["student", "faculty", "staff"]);
export const accountStatus = pgEnum("account_status", [
  "profile_incomplete", // email verified, profile not submitted
  "pending", // no longer used: people go straight in after their profile (DEC-007)
  "approved",
  "rejected", // no longer used
  "suspended",
]);
export const connectionStatus = pgEnum("connection_status", ["pending", "accepted", "declined"]);
export const reactionKind = pgEnum("reaction_kind", ["fire", "insight", "same", "talk"]);
export const reactionTarget = pgEnum("reaction_target", ["post", "comment"]);
export const rsvpStatus = pgEnum("rsvp_status", ["going", "interested"]);
export const groupMemberStatus = pgEnum("group_member_status", ["invited", "active", "declined", "left"]);
export const reportTarget = pgEnum("report_target", ["post", "comment", "message", "profile", "event", "story"]);
export const reportStatus = pgEnum("report_status", ["open", "actioned", "dismissed"]);
export const moderationAction = pgEnum("moderation_action", [
  "dismiss",
  "hide",
  "warn",
  "suspend",
  "remove",
  "restore",
]);
export const notificationKind = pgEnum("notification_kind", [
  "connection_request",
  "connection_accepted",
  "post_reaction",
  "comment",
  "comment_reply",
  "message",
  "group_invite",
  "group_joined",
  "event_update",
  "account_approved",
  "account_rejected",
  "moderation_warning",
]);

// ---------------------------------------------------------------------------
// Campus and identity
// ---------------------------------------------------------------------------
export type CampusSettings = {
  /** Connections an owner may invite to a presentation group (owner is extra). */
  groupMaxInvites: number;
  /** Resubmissions allowed after a rejection before the user must contact support (D-05). */
  maxResubmissions: number;
  /** Days a declined requester waits before asking again (D-12). */
  connectionRetryDays: number;
  /** Failed sign-ins before a pause, and pause length in minutes (D-14). */
  loginMaxFailures: number;
  loginLockMinutes: number;
  /** Grace period before a requested deletion is carried out (D-06). */
  deletionGraceDays: number;
};

export const campuses = pgTable("campuses", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  nameEn: text("name_en").notNull(),
  nameAr: text("name_ar").notNull(),
  settings: jsonb("settings").$type<CampusSettings>().notNull(),
  createdAt: createdAt(),
});

export const profiles = pgTable(
  "profiles",
  {
    userId: userRef("user_id").primaryKey(),
    campusId: uuid("campus_id")
      .notNull()
      .references(() => campuses.id),
    handle: text("handle"),
    displayName: text("display_name"),
    avatarKey: text("avatar_key"),
    coverKey: text("cover_key"),
    faculty: text("faculty"),
    graduationYear: smallint("graduation_year"),
    bio: text("bio"),
    locale: text("locale").notNull().default("ar"),
    accountType: accountType("account_type").notNull().default("student"),
    status: accountStatus("status").notNull().default("profile_incomplete"),
    rejectionReason: text("rejection_reason"),
    resubmissionCount: smallint("resubmission_count").notNull().default(0),
    // Privacy
    isPrivate: boolean("is_private").notNull().default(false),
    hideBio: boolean("hide_bio").notNull().default(false),
    hideFaculty: boolean("hide_faculty").notNull().default(false),
    hideYear: boolean("hide_year").notNull().default(false),
    // Server-controlled permissions. A badge never grants a permission.
    /** An admin confirmed this person is faculty or staff. Until then no badge shows. */
    roleVerified: boolean("role_verified").notNull().default(false),
    isAdmin: boolean("is_admin").notNull().default(false),
    isVerifiedOrganizer: boolean("is_verified_organizer").notNull().default(false),
    canCreateOfficialEvents: boolean("can_create_official_events").notNull().default(false), // D-07
    // Lifecycle
    submittedAt: ts("submitted_at"),
    approvedAt: ts("approved_at"),
    deletionRequestedAt: ts("deletion_requested_at"),
    suspendedUntil: ts("suspended_until"),
    onboardingDismissedAt: ts("onboarding_dismissed_at"),
    createdAt: createdAt(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("profiles_handle_lower_key").on(sql`lower(${t.handle})`),
    index("profiles_status_idx").on(t.status, t.submittedAt),
    index("profiles_faculty_year_idx").on(t.faculty, t.graduationYear),
    check("profiles_handle_format", sql`${t.handle} is null or ${t.handle} ~ '^[a-z0-9_]{3,20}$'`),
    check("profiles_bio_len", sql`${t.bio} is null or char_length(${t.bio}) <= 280`),
    check("profiles_year_range", sql`${t.graduationYear} is null or ${t.graduationYear} between 1990 and 2100`),
  ],
);

export const approvalEvents = pgTable(
  "approval_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userRef("user_id").notNull(),
    actorId: uuid("actor_id"),
    decision: text("decision").notNull(), // submitted | approved | rejected | resubmitted
    reason: text("reason"),
    createdAt: createdAt(),
  },
  (t) => [index("approval_events_user_idx").on(t.userId, t.createdAt)],
);

/** Append-only (UPDATE/DELETE blocked by trigger). */
export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id"),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id"),
    reason: text("reason"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (t) => [index("audit_log_created_idx").on(t.createdAt), index("audit_log_target_idx").on(t.targetType, t.targetId)],
);

export const loginAttempts = pgTable("login_attempts", {
  email: text("email").primaryKey(), // lower-cased
  failures: smallint("failures").notNull().default(0),
  lockedUntil: ts("locked_until"),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

/** Spam limits: how often one person (or address) did something in the current window. */
export const rateLimits = pgTable(
  "rate_limits",
  {
    bucket: text("bucket").primaryKey(),
    count: integer("count").notNull().default(1),
    resetsAt: ts("resets_at").notNull(),
  },
  (t) => [index("rate_limits_resets_idx").on(t.resetsAt)],
);

// ---------------------------------------------------------------------------
// Social graph
// ---------------------------------------------------------------------------
export const connections = pgTable(
  "connections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userLow: userRef("user_low").notNull(),
    userHigh: userRef("user_high").notNull(),
    requesterId: userRef("requester_id").notNull(),
    status: connectionStatus("status").notNull().default("pending"),
    createdAt: createdAt(),
    respondedAt: ts("responded_at"),
  },
  (t) => [
    uniqueIndex("connections_pair_key").on(t.userLow, t.userHigh),
    index("connections_high_idx").on(t.userHigh, t.status),
    check("connections_ordered_pair", sql`${t.userLow} < ${t.userHigh}`),
    check("connections_requester_in_pair", sql`${t.requesterId} in (${t.userLow}, ${t.userHigh})`),
  ],
);

export const blocks = pgTable(
  "blocks",
  {
    blockerId: userRef("blocker_id").notNull(),
    blockedId: userRef("blocked_id").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.blockerId, t.blockedId] }),
    index("blocks_blocked_idx").on(t.blockedId),
    check("blocks_not_self", sql`${t.blockerId} <> ${t.blockedId}`),
  ],
);

export const mutes = pgTable(
  "mutes",
  {
    muterId: userRef("muter_id").notNull(),
    mutedId: userRef("muted_id").notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.muterId, t.mutedId] }), check("mutes_not_self", sql`${t.muterId} <> ${t.mutedId}`)],
);

// ---------------------------------------------------------------------------
// Feed
// ---------------------------------------------------------------------------
export const posts = pgTable(
  "posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    campusId: uuid("campus_id")
      .notNull()
      .references(() => campuses.id),
    authorId: userRef("author_id").notNull(),
    body: text("body").notNull().default(""),
    hiddenAt: ts("hidden_at"),
    deletedAt: ts("deleted_at"),
    reactionCount: integer("reaction_count").notNull().default(0),
    commentCount: integer("comment_count").notNull().default(0),
    /** Set by an admin: sits above the ranked feed until this time. */
    pinnedUntil: ts("pinned_until"),
    editedAt: ts("edited_at"),
    createdAt: createdAt(),
  },
  (t) => [
    index("posts_feed_idx").on(t.campusId, t.createdAt.desc().nullsFirst(), t.id.desc().nullsFirst()),
    index("posts_author_idx").on(t.authorId, t.createdAt.desc().nullsFirst()),
    index("posts_pinned_idx").on(t.campusId, t.pinnedUntil).where(sql`${t.pinnedUntil} is not null`),
    check("posts_body_len", sql`char_length(${t.body}) <= 5000`),
  ],
);

export const postMedia = pgTable(
  "post_media",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    storageKey: text("storage_key").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    blurDataUrl: text("blur_data_url"),
    position: smallint("position").notNull(),
    /** What the photo shows, written by the author for people who can't see it. */
    alt: text("alt"),
  },
  (t) => [
    uniqueIndex("post_media_position_key").on(t.postId, t.position),
    check("post_media_max_four", sql`${t.position} between 0 and 3`),
    check("post_media_alt_len", sql`char_length(${t.alt}) <= 500`),
  ],
);

/** What a post said before each edit, so a reported post can't be quietly rewritten. Admins only. */
export const postEdits = pgTable(
  "post_edits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("post_edits_post_idx").on(t.postId, t.createdAt)],
);

/** One question per post: the post's text asks it. */
export const polls = pgTable("polls", {
  postId: uuid("post_id")
    .primaryKey()
    .references(() => posts.id, { onDelete: "cascade" }),
  endsAt: ts("ends_at").notNull(),
});

export const pollOptions = pgTable(
  "poll_options",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    postId: uuid("post_id")
      .notNull()
      .references(() => polls.postId, { onDelete: "cascade" }),
    position: smallint("position").notNull(),
    label: text("label").notNull(),
  },
  (t) => [
    uniqueIndex("poll_options_position_key").on(t.postId, t.position),
    unique("poll_options_post_id_key").on(t.postId, t.id),
    check("poll_options_max_four", sql`${t.position} between 0 and 3`),
    check("poll_options_label_len", sql`char_length(${t.label}) between 1 and 80`),
  ],
);

/** One vote per person. Who voted for what is never shown to anyone. */
export const pollVotes = pgTable(
  "poll_votes",
  {
    postId: uuid("post_id").notNull(),
    userId: userRef("user_id").notNull(),
    optionId: uuid("option_id").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.postId, t.userId] }),
    foreignKey({ name: "poll_votes_option_fk", columns: [t.postId, t.optionId], foreignColumns: [pollOptions.postId, pollOptions.id] }).onDelete("cascade"),
    index("poll_votes_option_idx").on(t.optionId),
  ],
);

export const comments = pgTable(
  "comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    authorId: userRef("author_id").notNull(),
    parentId: uuid("parent_id"), // one reply level, enforced by trigger
    body: text("body").notNull(),
    hiddenAt: ts("hidden_at"),
    deletedAt: ts("deleted_at"),
    reactionCount: integer("reaction_count").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [
    index("comments_post_idx").on(t.postId, t.createdAt),
    index("comments_author_idx").on(t.authorId, t.createdAt),
    check("comments_body_len", sql`char_length(${t.body}) between 1 and 2000`),
  ],
);

export const reactions = pgTable(
  "reactions",
  {
    userId: userRef("user_id").notNull(),
    targetType: reactionTarget("target_type").notNull(),
    targetId: uuid("target_id").notNull(),
    kind: reactionKind("kind").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.targetType, t.targetId] }),
    index("reactions_target_idx").on(t.targetType, t.targetId),
  ],
);

/** Which posts a member has seen. Private: never shown to authors or other members. Kept 30 days. */
export const postViews = pgTable(
  "post_views",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    viewerId: userRef("viewer_id").notNull(),
    firstSeenAt: ts("first_seen_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.postId, t.viewerId] }), index("post_views_viewer_idx").on(t.viewerId, t.postId)],
);

/** The saved order of one For you load, so later pages never repeat or skip posts. Kept 30 minutes. */
export const postStats = pgTable("post_stats", {
  postId: uuid("post_id")
    .primaryKey()
    .references(() => posts.id, { onDelete: "cascade" }),
  /** People other than the author who reacted or commented. */
  engaged: integer("engaged").notNull(),
  /** People other than the author who saw it. */
  views: integer("views").notNull(),
});

/** When each campus's post_stats were last counted, so only one request does it. */
export const postStatsRuns = pgTable("post_stats_runs", {
  campusId: uuid("campus_id")
    .primaryKey()
    .references(() => campuses.id, { onDelete: "cascade" }),
  countedAt: ts("counted_at").notNull(),
});

export const feedSessions = pgTable(
  "feed_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    viewerId: userRef("viewer_id").notNull(),
    postIds: uuid("post_ids").array().notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("feed_sessions_viewer_idx").on(t.viewerId, t.createdAt)],
);

// ---------------------------------------------------------------------------
// Stories (image only, 24 h, viewer shows each for 7 s per D-11)
// ---------------------------------------------------------------------------
export const stories = pgTable(
  "stories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    authorId: userRef("author_id").notNull(),
    storageKey: text("storage_key").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    hiddenAt: ts("hidden_at"),
    createdAt: createdAt(),
    expiresAt: ts("expires_at")
      .notNull()
      .default(sql`now() + interval '24 hours'`),
    purgedAt: ts("purged_at"),
  },
  (t) => [index("stories_author_idx").on(t.authorId, t.expiresAt)],
);

export const storyViews = pgTable(
  "story_views",
  {
    storyId: uuid("story_id")
      .notNull()
      .references(() => stories.id, { onDelete: "cascade" }),
    viewerId: userRef("viewer_id").notNull(),
    viewedAt: ts("viewed_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.storyId, t.viewerId] })],
);

// ---------------------------------------------------------------------------
// Messaging: 1:1 between accepted connections, or one chat per presentation group
// ---------------------------------------------------------------------------
export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Both set for a 1:1 chat, both empty for a group chat. */
    userLow: userRef("user_low"),
    userHigh: userRef("user_high"),
    /** Set for a group chat. Triggers keep its members the same as the group's. */
    groupId: uuid("group_id").references((): AnyPgColumn => presentationGroups.id, { onDelete: "cascade" }),
    lastMessageAt: ts("last_message_at"),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("conversations_pair_key").on(t.userLow, t.userHigh),
    uniqueIndex("conversations_group_key").on(t.groupId),
    check("conversations_one_kind", sql`(${t.groupId} is null) = (${t.userLow} is not null) and (${t.groupId} is null) = (${t.userHigh} is not null)`),
    check("conversations_ordered_pair", sql`${t.userLow} < ${t.userHigh}`),
  ],
);

export const conversationMembers = pgTable(
  "conversation_members",
  {
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    userId: userRef("user_id").notNull(),
    mutedAt: ts("muted_at"),
    lastReadAt: ts("last_read_at"),
    unreadCount: integer("unread_count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.conversationId, t.userId] }), index("conversation_members_user_idx").on(t.userId)],
);

export const messages = pgTable(
  "messages",
  {
    /** Client-generated UUID for idempotent sends. */
    id: uuid("id").primaryKey(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    senderId: userRef("sender_id").notNull(),
    body: text("body").notNull(),
    replyToId: uuid("reply_to_id"),
    editedAt: ts("edited_at"),
    deletedForAllAt: ts("deleted_for_all_at"),
    createdAt: createdAt(),
  },
  (t) => [
    index("messages_conversation_idx").on(t.conversationId, t.createdAt),
    index("messages_sender_idx").on(t.senderId, t.createdAt),
    check("messages_body_len", sql`char_length(${t.body}) between 1 and 4000`),
  ],
);

export const messageReceipts = pgTable(
  "message_receipts",
  {
    messageId: uuid("message_id")
      .notNull()
      .references(() => messages.id, { onDelete: "cascade" }),
    userId: userRef("user_id").notNull(),
    deliveredAt: ts("delivered_at"),
    seenAt: ts("seen_at"),
  },
  (t) => [primaryKey({ columns: [t.messageId, t.userId] }), index("message_receipts_undelivered_idx").on(t.userId).where(sql`${t.deliveredAt} is null`)],
);

export const messageHides = pgTable(
  "message_hides",
  {
    messageId: uuid("message_id")
      .notNull()
      .references(() => messages.id, { onDelete: "cascade" }),
    userId: userRef("user_id").notNull(),
  },
  (t) => [primaryKey({ columns: [t.messageId, t.userId] })],
);

export const messageReactions = pgTable(
  "message_reactions",
  {
    messageId: uuid("message_id")
      .notNull()
      .references(() => messages.id, { onDelete: "cascade" }),
    userId: userRef("user_id").notNull(),
    emoji: text("emoji").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.messageId, t.userId] }),
    check("message_reactions_emoji_len", sql`char_length(${t.emoji}) between 1 and 16`),
  ],
);

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------
export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    campusId: uuid("campus_id")
      .notNull()
      .references(() => campuses.id),
    creatorId: userRef("creator_id").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    category: text("category").notNull(),
    place: text("place").notNull(),
    coverKey: text("cover_key"),
    startsAt: ts("starts_at").notNull(),
    endsAt: ts("ends_at"),
    capacity: integer("capacity"),
    isOfficial: boolean("is_official").notNull().default(false),
    isPinned: boolean("is_pinned").notNull().default(false),
    cancelledAt: ts("cancelled_at"),
    hiddenAt: ts("hidden_at"),
    goingCount: integer("going_count").notNull().default(0),
    interestedCount: integer("interested_count").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [
    index("events_upcoming_idx").on(t.campusId, t.startsAt),
    check("events_title_len", sql`char_length(${t.title}) between 3 and 120`),
    check("events_ends_after_start", sql`${t.endsAt} is null or ${t.endsAt} > ${t.startsAt}`),
    check("events_capacity_positive", sql`${t.capacity} is null or ${t.capacity} > 0`),
  ],
);

export const eventRsvps = pgTable(
  "event_rsvps",
  {
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: userRef("user_id").notNull(),
    status: rsvpStatus("status").notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.eventId, t.userId] })],
);

// ---------------------------------------------------------------------------
// Presentation groups (owner + up to 10 invited connections = 11)
// ---------------------------------------------------------------------------
export const presentationGroups = pgTable(
  "presentation_groups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    campusId: uuid("campus_id")
      .notNull()
      .references(() => campuses.id),
    ownerId: userRef("owner_id").notNull(),
    subject: text("subject").notNull(),
    title: text("title").notNull(),
    deadline: ts("deadline"),
    archivedAt: ts("archived_at"),
    createdAt: createdAt(),
  },
  (t) => [check("groups_title_len", sql`char_length(${t.title}) between 2 and 120`)],
);

export const presentationGroupMembers = pgTable(
  "presentation_group_members",
  {
    groupId: uuid("group_id")
      .notNull()
      .references(() => presentationGroups.id, { onDelete: "cascade" }),
    userId: userRef("user_id").notNull(),
    status: groupMemberStatus("status").notNull(),
    invitedBy: uuid("invited_by"),
    createdAt: createdAt(),
    respondedAt: ts("responded_at"),
  },
  (t) => [primaryKey({ columns: [t.groupId, t.userId] }), index("group_members_user_idx").on(t.userId, t.status)],
);

// ---------------------------------------------------------------------------
// Notifications and safety
// ---------------------------------------------------------------------------
export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userRef("user_id").notNull(),
    actorId: userRef("actor_id"),
    kind: notificationKind("kind").notNull(),
    entityId: uuid("entity_id"),
    data: jsonb("data").$type<Record<string, string | number | null>>(),
    readAt: ts("read_at"),
    createdAt: createdAt(),
  },
  (t) => [
    index("notifications_user_idx").on(t.userId, t.createdAt.desc().nullsFirst()),
    index("notifications_unread_idx").on(t.userId).where(sql`${t.readAt} is null`),
  ],
);

export const reports = pgTable(
  "reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reporterId: userRef("reporter_id").notNull(),
    targetType: reportTarget("target_type").notNull(),
    targetId: uuid("target_id").notNull(),
    targetOwnerId: uuid("target_owner_id"),
    reason: text("reason").notNull(),
    details: text("details"),
    status: reportStatus("status").notNull().default("open"),
    resolvedBy: uuid("resolved_by"),
    resolvedAt: ts("resolved_at"),
    resolutionNote: text("resolution_note"),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("reports_one_per_reporter").on(t.reporterId, t.targetType, t.targetId),
    index("reports_queue_idx").on(t.status, t.createdAt),
  ],
);

export const moderationActions = pgTable(
  "moderation_actions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Kept (as null) when the admin deletes their account, so the history survives.
    moderatorId: uuid("moderator_id").references(() => authUsers.id, { onDelete: "set null" }),
    action: moderationAction("action").notNull(),
    targetType: reportTarget("target_type").notNull(),
    targetId: uuid("target_id").notNull(),
    subjectUserId: uuid("subject_user_id"),
    reason: text("reason").notNull(),
    reportId: uuid("report_id"),
    appealText: text("appeal_text"),
    appealedAt: ts("appealed_at"),
    appealDecision: text("appeal_decision"),
    createdAt: createdAt(),
  },
  (t) => [index("moderation_actions_subject_idx").on(t.subjectUserId, t.createdAt)],
);
