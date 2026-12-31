import { eq } from "drizzle-orm";
import type { Database } from "../db";
import { user } from "../db/schema";

/** Names that would look like they speak for BrokenYard. */
const reserved = new Set(["admin", "brokenyard", "cron", "deleted", "deleted-user", "grep", "moderator", "support"]);
export const isReserved = (username: string) => reserved.has(username);

/** Turns a GitHub username into one that fits our rules, and adds digits when somebody already has it. */
export async function freeUsername(db: Database, login: string) {
  const base = login.toLowerCase().replace(/[^a-z\d]+/g, "-").replace(/^-|-$/g, "").slice(0, 24).replace(/-$/, "");
  let name = base.length < 3 ? `user-${base || "new"}` : base;
  while (isReserved(name) || (await db.query.user.findFirst({ columns: { id: true }, where: eq(user.username, name) }))) {
    name = `${base || "user"}-${crypto.getRandomValues(new Uint16Array(1))[0]! % 10_000}`;
  }
  return name;
}
