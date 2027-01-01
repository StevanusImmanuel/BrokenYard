import { earnedBadges, type BadgeId, type Me, type Pass, type ProfileEdit, type Solve } from "contract";
import { and, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { cases } from "../cases";
import type { Database } from "../db";
import { account, discussion, progress, reply, user, userBadge } from "../db/schema";
import type { User } from "../env";
import { isTaken, Refusal } from "../errors";
import { countWaiting } from "./moderation";
import { isReserved } from "./username";

type Row = typeof progress.$inferSelect;

/** What the clock says right now. */
export const readClock = ({ clockMs, clockSince }: Pick<Row, "clockMs" | "clockSince">, now = Date.now()) => ({ ms: clockMs + (clockSince ? Math.max(0, now - clockSince.getTime()) : 0), isRunning: clockSince !== null });

export const hintsThisTime = (row: Row) => (row.againAt ? row.againHints : (row.lastHints ?? row.hintsOpened));

const statusOf = (row: Row) => (row.solvedAt ? "solved" : row.gaveUpAt ? "gave_up" : "in_progress");

/** Picking your own answer is fine, but it doesn't count as helping someone. */
const countBestAnswers = (db: Database, id: string) =>
  db.$count(discussion, and(sql`${discussion.authorId} is not ${id}`, inArray(discussion.acceptedReplyId, db.select({ id: reply.id }).from(reply).where(and(eq(reply.authorId, id), eq(reply.isHidden, false))))));

/** Pages only load pictures from GitHub, so anything else would just be a broken image. */
const photoOf = (image: string | null) => (image?.startsWith("https://avatars.githubusercontent.com/") ? image : null);

const readBadges = (db: Database, id: string) => db.select().from(userBadge).where(eq(userBadge.userId, id)).orderBy(userBadge.earnedAt);
const showBadges = (badges: Awaited<ReturnType<typeof readBadges>>) => badges.map(({ badgeId, earnedAt }) => ({ id: badgeId as BadgeId, earnedAt: earnedAt.toISOString() }));

/** What everyone can see of someone. Picks each thing by hand, so a new column never shows up here by itself. */
export async function readPass(db: Database, me: User, admins: Set<string>, username: string): Promise<Pass> {
  const [found] = await db.select({ user, githubId: account.accountId }).from(user).leftJoin(account, eq(account.userId, user.id)).where(eq(user.username, username));
  if (!found || (found.user.suspendedAt && !me.isAdmin)) throw new Refusal("NOT_FOUND");
  const { id, name, bio, image, createdAt } = found.user;
  const [badges, solved, bestAnswers] = await Promise.all([readBadges(db, id), db.$count(progress, and(eq(progress.userId, id), isNotNull(progress.solvedAt))), countBestAnswers(db, id)]);
  return { username, displayName: name, bio, photo: photoOf(image), joinedAt: createdAt.toISOString(), isAdmin: found.githubId !== null && admins.has(found.githubId), solved, bestAnswers, badges: showBadges(badges) };
}

export async function readMe(db: Database, { id, username, displayName, bio, image, createdAt, isAdmin }: User): Promise<Me> {
  const [rows, badges, best, reportsWaiting] = await Promise.all([
    db.select().from(progress).where(eq(progress.userId, id)).orderBy(progress.startedAt),
    readBadges(db, id),
    countBestAnswers(db, id),
    isAdmin ? countWaiting(db) : 0,
  ]);
  return {
    username,
    displayName,
    bio,
    photo: photoOf(image),
    joinedAt: createdAt.toISOString(),
    role: isAdmin ? "admin" : "member",
    reportsWaiting,
    bestAnswers: best,
    progress: rows.map((row) => {
      const status = statusOf(row);
      return {
        caseId: row.caseId,
        status,
        hintsOpened: row.hintsOpened,
        gaveUp: row.gaveUpAt !== null,
        hintsThisTime: hintsThisTime(row),
        sessionCode: row.sessionCode,
        startedAt: row.startedAt.toISOString(),
        finishedAt: (row.solvedAt ?? row.gaveUpAt)?.toISOString() ?? null,
        clock: readClock(row),
        bestMs: row.bestMs,
        isAgain: row.againAt !== null,
        lesson: status === "in_progress" ? null : (cases.find((one) => one.id === row.caseId)?.debrief?.lesson ?? null),
      };
    }),
    badges: showBadges(badges),
  };
}

export async function editProfile(db: Database, me: User, { username, displayName, bio }: ProfileEdit): Promise<User> {
  if (username !== me.username && isReserved(username)) throw new Refusal("USERNAME_TAKEN");
  const edit = { username, bio: bio || null };
  try {
    await db.update(user).set({ ...edit, name: displayName, updatedAt: new Date() }).where(eq(user.id, me.id));
  } catch (e) {
    throw isTaken(e, "user.username") ? new Refusal("USERNAME_TAKEN") : e;
  }
  return { ...me, ...edit, displayName };
}

/** Everything goes with it, also what they wrote. Deleting a question takes its replies along, whoever wrote them. */
export const deleteAccount = (db: Database, id: string) =>
  db.batch([
    // A question they helped with goes back to waiting for an answer.
    db.update(discussion).set({ acceptedReplyId: null }).where(inArray(discussion.acceptedReplyId, db.select({ id: reply.id }).from(reply).where(eq(reply.authorId, id)))),
    db.delete(reply).where(eq(reply.authorId, id)),
    db.delete(discussion).where(eq(discussion.authorId, id)),
    db.delete(user).where(eq(user.id, id)),
  ]);

/** Hands out the badges they've just earned, and says which. Asking twice doesn't give two. */
export async function giveBadges(db: Database, userId: string) {
  const [rows, bestAnswers] = await Promise.all([db.select().from(progress).where(eq(progress.userId, userId)), countBestAnswers(db, userId)]);
  const solves: Solve[] = rows.filter((row) => row.solvedAt).map((row) => ({ caseId: row.caseId, hintsOpened: row.hintsOpened, gaveUp: row.gaveUpAt !== null }));
  const earnedAt = new Date();
  const earned = earnedBadges(solves, bestAnswers).map((badgeId) => ({ userId, badgeId, earnedAt }));
  const fresh = earned.length ? await db.insert(userBadge).values(earned).onConflictDoNothing().returning({ id: userBadge.badgeId }) : [];
  return { solvedCount: solves.length, newBadges: fresh.map(({ id }) => id as BadgeId) };
}
