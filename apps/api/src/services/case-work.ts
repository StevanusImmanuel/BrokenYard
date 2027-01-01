import { completionCode, normalizeCode, type Clock, type StartReply, type SubmitReply } from "contract";
import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { openCase } from "../cases";
import type { Database } from "../db";
import { progress } from "../db/schema";
import type { User } from "../env";
import { Refusal } from "../errors";
import { giveBadges, hintsThisTime, readClock } from "./account";

const MAX_WRONG = 10;
const LOCK_MS = 10 * 60 * 1000;
/** Without I, L, O and 0, which are easy to misread. 32 of them, so every byte lands evenly. */
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ123456789";
const newSessionCode = () => [...crypto.getRandomValues(new Uint8Array(8))].map((byte) => LETTERS[byte % LETTERS.length]).join("");

const mine = (user: User, caseId: string) => and(eq(progress.userId, user.id), eq(progress.caseId, caseId));

async function started(db: Database, user: User, caseId: string) {
  const row = await db.query.progress.findFirst({ where: mine(user, caseId) });
  if (!row) throw new Refusal("NOT_FOUND");
  return row;
}

/** Starting again gives the same code, so whatever is on their laptop keeps working. */
export async function startCase(db: Database, user: User, id: string): Promise<StartReply> {
  const { slug } = openCase(id);
  await db.insert(progress).values({ userId: user.id, caseId: id, sessionCode: newSessionCode(), startedAt: new Date() }).onConflictDoNothing({ target: [progress.userId, progress.caseId] });
  const { sessionCode } = await started(db, user, id);
  return { caseId: id, sessionCode, download: `/app/downloads/${id}-${slug}.zip` };
}

export async function submitCode(db: Database, user: User, id: string, typed: string): Promise<SubmitReply> {
  const { salt } = openCase(id);
  const row = await started(db, user, id);
  const now = new Date();
  if (row.lockedUntil && row.lockedUntil > now) throw new Refusal("TOO_MANY_ATTEMPTS");
  const code = normalizeCode(typed);
  if (!code) throw new Refusal("INVALID_INPUT");
  if (code !== (await completionCode(row.sessionCode, id, salt))) {
    // Counted by the database, so guesses sent at the same moment all count.
    const wrong = sql`case when ${progress.lockedUntil} <= ${now.getTime()} then 1 else ${progress.wrongCodes} + 1 end`;
    await db
      .update(progress)
      .set({ wrongCodes: wrong, lockedUntil: sql`case when (${wrong}) >= ${MAX_WRONG} then ${now.getTime() + LOCK_MS} end` })
      .where(mine(user, id));
    throw new Refusal("CODE_MISMATCH");
  }
  const ms = readClock(row, now.getTime()).ms || null;
  // Typing in an answer you've just been shown isn't a time worth keeping.
  const counts = isOpen(row) && ms !== null && !(row.gaveUpAt && !row.solvedAt);
  const isBest = counts && (row.bestMs === null || ms < row.bestMs);
  await db
    .update(progress)
    .set({ solvedAt: row.solvedAt ?? now, againAt: null, clockMs: ms ?? 0, clockSince: null, ...(row.againAt && { lastHints: row.againHints }), ...(isBest && { bestMs: ms }) })
    .where(mine(user, id));
  return { status: "solved", ...(await giveBadges(db, user.id)), ms: counts ? ms : null, isBest, hints: hintsThisTime(row) };
}

type Row = typeof progress.$inferSelect;
/** There's something left to fix, so the clock can run. */
const isOpen = (row: Row) => (row.solvedAt ? row.againAt !== null : row.gaveUpAt === null);

export async function setClock(db: Database, user: User, id: string, isRunning: boolean): Promise<Clock> {
  openCase(id);
  const now = Date.now();
  if (isOpen(await started(db, user, id))) {
    const since = sql`coalesce(${progress.clockSince}, ${now})`;
    // Added up by the database, so pausing twice at once doesn't count anything twice.
    await db
      .update(progress)
      .set(isRunning ? { clockSince: since } : { clockMs: sql`${progress.clockMs} + ${now} - ${since}`, clockSince: null })
      .where(mine(user, id));
  }
  return readClock(await started(db, user, id));
}

/** Once more from the start. What they earned the first time stays theirs. */
export async function tryAgain(db: Database, user: User, id: string, again: boolean) {
  openCase(id);
  const row = await started(db, user, id);
  if (!row.solvedAt) throw new Refusal("CASE_LOCKED");
  await db.update(progress).set({ againAt: again ? new Date() : null, againHints: 0, clockMs: 0, clockSince: null }).where(mine(user, id));
}

/** Giving up on a case that's solved changes nothing. */
export async function giveUp(db: Database, user: User, id: string) {
  openCase(id);
  const row = await started(db, user, id);
  if (row.solvedAt) return { status: "solved" };
  await db.update(progress).set({ gaveUpAt: new Date(), clockSince: null }).where(and(mine(user, id), isNull(progress.solvedAt), isNull(progress.gaveUpAt)));
  return { status: "gave_up" };
}

export async function openHint(db: Database, user: User, id: string, no: number) {
  if (!(no >= 1 && no <= openCase(id).hints)) throw new Refusal("NOT_FOUND");
  await started(db, user, id);
  // Every go has its own count. Reading hints after you've solved it doesn't count against you.
  await db.batch([
    db.update(progress).set({ hintsOpened: sql`max(${progress.hintsOpened}, ${no})` }).where(and(mine(user, id), isNull(progress.solvedAt))),
    db.update(progress).set({ againHints: sql`max(${progress.againHints}, ${no})` }).where(and(mine(user, id), isNotNull(progress.againAt))),
  ]);
}

export async function readDebrief(db: Database, user: User, id: string) {
  const { debrief } = openCase(id);
  if (user.isAdmin) return debrief;
  const row = await started(db, user, id);
  if (!row.solvedAt && !row.gaveUpAt) throw new Refusal("CASE_LOCKED");
  return debrief;
}
