import type { Decision, Overview, ReportedPost, ReportReason, SuspendedPeople } from "contract";
import { and, desc, eq, exists, gt, inArray, isNotNull, isNull, not, or } from "drizzle-orm";
import type { Database } from "../db";
import { account, discussion, reply, report, session, user } from "../db/schema";
import { Refusal } from "../errors";
import { authorColumns, authorOf } from "./community";

const MOST = 50;

/** Reported, and nobody has looked at it since. */
const isWaiting = {
  discussion: (db: Database) =>
    exists(db.select({ id: report.id }).from(report).where(and(eq(report.discussionId, discussion.id), isNull(report.replyId), or(isNull(discussion.decidedAt), gt(report.createdAt, discussion.decidedAt))))),
  reply: (db: Database) =>
    exists(db.select({ id: report.id }).from(report).where(and(eq(report.discussionId, reply.discussionId), eq(report.replyId, reply.id), or(isNull(reply.decidedAt), gt(report.createdAt, reply.decidedAt))))),
};

export async function countWaiting(db: Database) {
  const [questions, replies] = await Promise.all([db.$count(discussion, isWaiting.discussion(db)), db.$count(reply, isWaiting.reply(db))]);
  return questions + replies;
}

export async function readOverview(db: Database): Promise<Overview> {
  const [waiting, hiddenQuestions, hiddenReplies, suspended, unanswered] = await Promise.all([
    countWaiting(db),
    db.$count(discussion, eq(discussion.isHidden, true)),
    db.$count(reply, eq(reply.isHidden, true)),
    db.$count(user, isNotNull(user.suspendedAt)),
    db.$count(discussion, and(isNull(discussion.acceptedReplyId), eq(discussion.isHidden, false))),
  ]);
  return { waiting, hidden: hiddenQuestions + hiddenReplies, suspended, unanswered };
}

/** The 50 that matter most. Deciding about one makes room for the next. */
export async function listReported(db: Database, admins: Set<string>, status: "waiting" | "done"): Promise<ReportedPost[]> {
  const shared = { ...authorColumns, suspendedAt: user.suspendedAt, questionTitle: discussion.title };
  const [questions, replies] = await Promise.all([
    db
      .select({ post: discussion, ...shared })
      .from(discussion)
      .leftJoin(user, eq(user.id, discussion.authorId))
      .leftJoin(account, eq(account.userId, user.id))
      .where(status === "waiting" ? isWaiting.discussion(db) : and(isNotNull(discussion.decidedAt), not(isWaiting.discussion(db))))
      .orderBy(desc(discussion.decidedAt), discussion.createdAt)
      .limit(MOST),
    db
      .select({ post: reply, ...shared })
      .from(reply)
      .innerJoin(discussion, eq(discussion.id, reply.discussionId))
      .leftJoin(user, eq(user.id, reply.authorId))
      .leftJoin(account, eq(account.userId, user.id))
      .where(status === "waiting" ? isWaiting.reply(db) : and(isNotNull(reply.decidedAt), not(isWaiting.reply(db))))
      .orderBy(desc(reply.decidedAt), reply.createdAt)
      .limit(MOST),
  ]);
  const rows = [...questions.map((row) => ({ ...row, targetType: "discussion" as const, questionId: row.post.id })), ...replies.map((row) => ({ ...row, targetType: "reply" as const, questionId: row.post.discussionId }))];
  const questionIds = [...new Set(rows.map((row) => row.questionId))];
  const reports = questionIds.length ? await db.select().from(report).where(inArray(report.discussionId, questionIds)).orderBy(report.createdAt) : [];

  const posts = rows.map(({ post, targetType, questionId, questionTitle, suspendedAt, ...author }): ReportedPost => {
    const about = reports.filter((r) => r.discussionId === questionId && r.replyId === (targetType === "reply" ? post.id : null));
    const reasons: Partial<Record<ReportReason, number>> = {};
    for (const { reason } of about) reasons[reason] = (reasons[reason] ?? 0) + 1;
    return {
      targetType,
      targetId: post.id,
      questionId,
      questionTitle,
      author: authorOf(author, admins),
      isSuspended: suspendedAt !== null,
      body: post.body,
      isHidden: post.isHidden,
      createdAt: post.createdAt.toISOString(),
      reasons,
      reportedAt: (about.at(-1)?.createdAt ?? post.decidedAt ?? post.createdAt).toISOString(),
      decidedAt: status === "done" ? (post.decidedAt?.toISOString() ?? null) : null,
    };
  });
  // A leaked password can do harm right now, so those go first. After that, whatever has waited longest.
  const urgent = (post: ReportedPost) => Number(post.reasons.secret !== undefined);
  posts.sort((a, b) => (status === "done" ? b.decidedAt!.localeCompare(a.decidedAt!) : urgent(b) - urgent(a) || a.reportedAt.localeCompare(b.reportedAt)));
  return posts.slice(0, MOST);
}

export async function decide(db: Database, { targetType, targetId, decision }: Decision) {
  const table = targetType === "reply" ? reply : discussion;
  const found = await db
    .update(table)
    .set({ isHidden: decision === "hide", decidedAt: decision === "reopen" ? null : new Date() })
    .where(eq(table.id, targetId))
    .returning({ id: table.id });
  if (!found.length) throw new Refusal("NOT_FOUND");
}

export async function listSuspended(db: Database): Promise<SuspendedPeople> {
  const rows = await db.select().from(user).where(isNotNull(user.suspendedAt)).orderBy(desc(user.suspendedAt)).limit(MOST);
  return { people: rows.map((row) => ({ username: row.username, displayName: row.name, since: row.suspendedAt!.toISOString() })) };
}

export async function setSuspended(db: Database, admins: Set<string>, username: string, suspended: boolean) {
  const [found] = await db.select({ id: user.id, githubId: account.accountId }).from(user).leftJoin(account, eq(account.userId, user.id)).where(eq(user.username, username));
  if (!found) throw new Refusal("NOT_FOUND");
  if (found.githubId && admins.has(found.githubId)) throw new Refusal("NOT_ALLOWED");
  await db.batch([
    db.update(user).set({ suspendedAt: suspended ? new Date() : null }).where(eq(user.id, found.id)),
    // Signs them out everywhere. Lifting it doesn't bring those sessions back, and there are none by then.
    db.delete(session).where(eq(session.userId, found.id)),
  ]);
  return found.id;
}
