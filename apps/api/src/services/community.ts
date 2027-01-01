import type { Discussion, NewQuestion, NewReply, NewReport, QuestionPage } from "contract";
import { and, count, desc, eq, gt, isNull, lt, or, sql, type SQL } from "drizzle-orm";
import { openCase } from "../cases";
import type { Database } from "../db";
import { account, discussion, reply, report, user } from "../db/schema";
import type { User } from "../env";
import { Refusal } from "../errors";

const PAGE = 20;
const HOUR = 60 * 60 * 1000;
const PER_HOUR = { discussion: 5, reply: 20 };
const tables = { discussion, reply };
export type PostType = keyof typeof tables;

export const newId = () => crypto.randomUUID();

/** The columns that say who wrote something. Needs joins with `user` and `account`. */
export const authorColumns = { username: user.username, displayName: user.name, githubId: account.accountId };
export interface AuthorRow {
  username: string | null;
  displayName: string | null;
  githubId: string | null;
}
/** Null when there's no account behind it anymore. */
export const authorOf = ({ username, displayName, githubId }: AuthorRow, admins: Set<string>) =>
  username === null || displayName === null ? null : { username, displayName, isAdmin: githubId !== null && admins.has(githubId) };

/** Refuses when there's nothing there, or when it's hidden from you. */
async function visible(db: Database, me: User, type: PostType, id: string) {
  const table = tables[type];
  const [post] = await db.select({ id: table.id, authorId: table.authorId, isHidden: table.isHidden }).from(table).where(eq(table.id, id));
  if (!post || (post.isHidden && !me.isAdmin)) throw new Refusal("NOT_FOUND");
  return post;
}
async function owned(db: Database, me: User, type: PostType, id: string) {
  const post = await visible(db, me, type, id);
  if (post.authorId !== me.id) throw new Refusal("NOT_ALLOWED");
}

async function checkPace(db: Database, me: User, type: PostType) {
  const table = tables[type];
  const recent = await db.$count(table, and(eq(table.authorId, me.id), gt(table.createdAt, new Date(Date.now() - HOUR))));
  if (recent >= PER_HOUR[type]) throw new Refusal("TOO_MANY_POSTS");
}

export interface QuestionFilter {
  caseId?: string;
  words?: string;
  waiting: boolean;
  /** Where the last page stopped: "<time>_<id>". */
  cursor?: string;
}

function after(cursor: string): SQL | undefined {
  const [, time, id] = /^(\d{1,15})_([\w-]{1,40})$/.exec(cursor) ?? [];
  if (!time || !id) throw new Refusal("INVALID_INPUT");
  const at = new Date(Number(time));
  return or(lt(discussion.createdAt, at), and(eq(discussion.createdAt, at), lt(discussion.id, id)));
}

export async function listQuestions(db: Database, me: User, admins: Set<string>, { caseId, words, waiting, cursor }: QuestionFilter): Promise<QuestionPage> {
  const rows = await db
    .select({
      id: discussion.id,
      caseId: discussion.caseId,
      title: discussion.title,
      createdAt: discussion.createdAt,
      acceptedReplyId: discussion.acceptedReplyId,
      replies: count(reply.id),
      ...authorColumns,
    })
    .from(discussion)
    .leftJoin(user, eq(user.id, discussion.authorId))
    .leftJoin(account, eq(account.userId, user.id))
    .leftJoin(reply, and(eq(reply.discussionId, discussion.id), eq(reply.isHidden, false)))
    .where(
      and(
        me.isAdmin ? undefined : eq(discussion.isHidden, false),
        caseId ? eq(discussion.caseId, caseId) : undefined,
        waiting ? isNull(discussion.acceptedReplyId) : undefined,
        words ? sql`instr(lower(${discussion.title} || ' ' || ${discussion.body}), lower(${words})) > 0` : undefined,
        cursor ? after(cursor) : undefined,
      ),
    )
    .groupBy(discussion.id)
    .orderBy(desc(discussion.createdAt), desc(discussion.id))
    .limit(PAGE + 1);
  const page = rows.slice(0, PAGE);
  const last = page.at(-1);
  return {
    questions: page.map((row) => ({
      id: row.id,
      caseId: row.caseId,
      title: row.title,
      author: authorOf(row, admins),
      createdAt: row.createdAt.toISOString(),
      replies: row.replies,
      isAnswered: row.acceptedReplyId !== null,
    })),
    next: rows.length > PAGE && last ? `${last.createdAt.getTime()}_${last.id}` : null,
  };
}

export async function readQuestion(db: Database, me: User, admins: Set<string>, id: string): Promise<Discussion> {
  const [[question], replies] = await Promise.all([
    db.select({ post: discussion, ...authorColumns }).from(discussion).leftJoin(user, eq(user.id, discussion.authorId)).leftJoin(account, eq(account.userId, user.id)).where(eq(discussion.id, id)),
    db.select({ post: reply, ...authorColumns }).from(reply).leftJoin(user, eq(user.id, reply.authorId)).leftJoin(account, eq(account.userId, user.id)).where(eq(reply.discussionId, id)).orderBy(reply.createdAt, reply.id),
  ]);
  if (!question || (question.post.isHidden && !me.isAdmin)) throw new Refusal("NOT_FOUND");
  const show = (row: { post: Omit<typeof reply.$inferSelect, "discussionId"> } & AuthorRow) => ({
    id: row.post.id,
    author: authorOf(row, admins),
    body: row.post.isHidden && !me.isAdmin ? "" : row.post.body,
    isHidden: row.post.isHidden,
    hasSpoiler: row.post.hasSpoiler,
    createdAt: row.post.createdAt.toISOString(),
    editedAt: row.post.editedAt?.toISOString() ?? null,
    isMine: row.post.authorId === me.id,
  });
  const { caseId, title, acceptedReplyId } = question.post;
  return { ...show(question), caseId, title, acceptedReplyId, replies: replies.map(show) };
}

export async function askQuestion(db: Database, me: User, { caseId, title, body, hasSpoiler }: NewQuestion) {
  openCase(caseId);
  await checkPace(db, me, "discussion");
  const id = newId();
  await db.insert(discussion).values({ id, authorId: me.id, caseId, title, body, hasSpoiler, createdAt: new Date() });
  return { id };
}

export async function addReply(db: Database, me: User, discussionId: string, { body, hasSpoiler }: NewReply) {
  await visible(db, me, "discussion", discussionId);
  await checkPace(db, me, "reply");
  const id = newId();
  await db.insert(reply).values({ id, discussionId, authorId: me.id, body, hasSpoiler, createdAt: new Date() });
  return { id };
}

export async function editPost(db: Database, me: User, type: PostType, id: string, body: string) {
  await owned(db, me, type, id);
  const table = tables[type];
  await db.update(table).set({ body, editedAt: new Date() }).where(eq(table.id, id));
}

/** Your own, or anyone's if you're an admin. Says whether it was someone else's. */
export async function deletePost(db: Database, me: User, type: PostType, id: string) {
  const { authorId } = await visible(db, me, type, id);
  if (authorId !== me.id && !me.isAdmin) throw new Refusal("NOT_ALLOWED");
  if (type === "discussion") await db.delete(discussion).where(eq(discussion.id, id));
  else await db.batch([db.update(discussion).set({ acceptedReplyId: null }).where(eq(discussion.acceptedReplyId, id)), db.delete(reply).where(eq(reply.id, id))]);
  return authorId !== me.id;
}

/** Only the one who asked can say what worked. Gives back who helped them. */
export async function acceptReply(db: Database, me: User, id: string, replyId: string | null) {
  await owned(db, me, "discussion", id);
  if (replyId && !(await db.$count(reply, and(eq(reply.id, replyId), eq(reply.discussionId, id), eq(reply.isHidden, false))))) throw new Refusal("NOT_FOUND");
  await db.update(discussion).set({ acceptedReplyId: replyId }).where(eq(discussion.id, id));
  const [helper] = replyId ? await db.select({ id: reply.authorId }).from(reply).where(eq(reply.id, replyId)) : [];
  return helper?.id;
}

export async function reportPost(db: Database, me: User, { targetType, targetId, reason }: NewReport) {
  const post = await visible(db, me, targetType, targetId);
  if (post.authorId === me.id) throw new Refusal("NOT_ALLOWED");
  const [about] = targetType === "reply" ? await db.select({ discussionId: reply.discussionId, replyId: reply.id }).from(reply).where(eq(reply.id, targetId)) : [{ discussionId: targetId, replyId: null }];
  if (!about) throw new Refusal("NOT_FOUND");
  // Saying it twice doesn't make it two reports.
  await db.insert(report).values({ id: newId(), reporterId: me.id, ...about, reason, createdAt: new Date() }).onConflictDoNothing();
}
