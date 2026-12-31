import { lt } from "drizzle-orm";
import type { Database } from "../db";
import { session, verification } from "../db/schema";

/** Runs once a day. The About page promises that login details are gone within a day of a login ending. */
export async function cleanUp(db: Database) {
  const now = new Date();
  await db.batch([db.delete(session).where(lt(session.expiresAt, now)), db.delete(verification).where(lt(verification.expiresAt, now))]);
}
