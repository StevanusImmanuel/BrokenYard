// After a change here, run `pnpm --filter api db:generate` and commit the migration it writes.
import { sql } from "drizzle-orm";
import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const when = (name: string) => integer(name, { mode: "timestamp_ms" });
const yesNo = (name: string) => integer(name, { mode: "boolean" });

// Better Auth reads and writes these four, so the names on the left are its own.
export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  /** The name people see. */
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: yesNo("email_verified").notNull(),
  image: text("image"),
  createdAt: when("created_at").notNull(),
  updatedAt: when("updated_at").notNull(),
  username: text("username").notNull().unique(),
  bio: text("bio"),
  suspendedAt: when("suspended_at"),
});

export const session = sqliteTable(
  "session",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    expiresAt: when("expires_at").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: when("created_at").notNull(),
    updatedAt: when("updated_at").notNull(),
  },
  (t) => [index("session_user").on(t.userId), index("session_expires").on(t.expiresAt)],
);

export const account = sqliteTable(
  "account",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Their ID at GitHub. */
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    // Better Auth wants these columns, but auth.ts keeps them empty.
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: when("access_token_expires_at"),
    refreshTokenExpiresAt: when("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: when("created_at").notNull(),
    updatedAt: when("updated_at").notNull(),
  },
  (t) => [index("account_user").on(t.userId), uniqueIndex("account_provider").on(t.providerId, t.accountId)],
);

export const verification = sqliteTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: when("expires_at").notNull(),
    createdAt: when("created_at").notNull(),
    updatedAt: when("updated_at").notNull(),
  },
  (t) => [index("verification_identifier").on(t.identifier)],
);

/** One row for every case someone started. */
export const progress = sqliteTable(
  "progress",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    caseId: text("case_id").notNull(),
    sessionCode: text("session_code").notNull().unique(),
    hintsOpened: integer("hints_opened").notNull().default(0),
    wrongCodes: integer("wrong_codes").notNull().default(0),
    lockedUntil: when("locked_until"),
    startedAt: when("started_at").notNull(),
    /** Stays when they solve it after all. */
    gaveUpAt: when("gave_up_at"),
    solvedAt: when("solved_at"),
    /** Time on the clock before it last started. */
    clockMs: integer("clock_ms").notNull().default(0),
    /** Since when it's been running. Empty while it's paused. */
    clockSince: when("clock_since"),
    bestMs: integer("best_ms"),
    /** Set while they do a solved case once more. */
    againAt: when("again_at"),
    /** Hints opened in the redo they're on. */
    againHints: integer("again_hints").notNull().default(0),
    /** The same for the last redo they finished. */
    lastHints: integer("last_hints"),
  },
  (t) => [primaryKey({ columns: [t.userId, t.caseId] })],
);

export const userBadge = sqliteTable(
  "user_badge",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    badgeId: text("badge_id").notNull(),
    earnedAt: when("earned_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.badgeId] })],
);

/** What questions and replies have in common. */
const post = {
  id: text("id").primaryKey(),
  // deleteAccount takes their posts along, so this is only ever empty when someone is removed by hand.
  authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
  body: text("body").notNull(),
  hasSpoiler: yesNo("has_spoiler").notNull(),
  isHidden: yesNo("is_hidden").notNull().default(false),
  /** When an admin last looked at the reports about it. Later reports put it back on the list. */
  decidedAt: when("decided_at"),
  createdAt: when("created_at").notNull(),
  editedAt: when("edited_at"),
};

export const discussion = sqliteTable(
  "discussion",
  {
    ...post,
    caseId: text("case_id").notNull(),
    title: text("title").notNull(),
    acceptedReplyId: text("accepted_reply_id"),
  },
  (t) => [index("discussion_created").on(t.createdAt), index("discussion_case").on(t.caseId, t.createdAt), index("discussion_author").on(t.authorId, t.createdAt)],
);

export const reply = sqliteTable(
  "reply",
  {
    ...post,
    discussionId: text("discussion_id")
      .notNull()
      .references(() => discussion.id, { onDelete: "cascade" }),
  },
  (t) => [index("reply_discussion").on(t.discussionId, t.createdAt), index("reply_author").on(t.authorId, t.createdAt)],
);

export const report = sqliteTable(
  "report",
  {
    id: text("id").primaryKey(),
    reporterId: text("reporter_id").references(() => user.id, { onDelete: "set null" }),
    discussionId: text("discussion_id")
      .notNull()
      .references(() => discussion.id, { onDelete: "cascade" }),
    /** Empty when it's about the question itself. */
    replyId: text("reply_id").references(() => reply.id, { onDelete: "cascade" }),
    reason: text("reason", { enum: ["secret", "spoiler", "rude", "spam"] }).notNull(),
    createdAt: when("created_at").notNull(),
  },
  // One report per person per post.
  (t) => [
    uniqueIndex("report_question_once").on(t.reporterId, t.discussionId).where(sql`reply_id is null`),
    uniqueIndex("report_reply_once").on(t.reporterId, t.replyId),
    index("report_post").on(t.discussionId, t.replyId),
  ],
);
