import { errorStatus, type ErrorCode, type ErrorReply } from "contract";
import { DrizzleQueryError } from "drizzle-orm/errors";
import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { App } from "./env";
import { log } from "./log";

const messages: Record<ErrorCode, string> = {
  INVALID_INPUT: "Check the highlighted fields.",
  CODE_MISMATCH: "That code doesn't match this case. Copy it again from ./yard check.",
  SIGN_IN_REQUIRED: "Your session ended. Sign in again to keep going.",
  CASE_LOCKED: "Solve the case or give up to read the debrief.",
  ACCOUNT_SUSPENDED: "Your account is suspended.",
  NOT_ALLOWED: "You can only change what you wrote.",
  NOT_FOUND: "We couldn't find that.",
  USERNAME_TAKEN: "Someone already has that username.",
  TOO_MANY_ATTEMPTS: "Too many wrong codes. Try again in 10 minutes.",
  TOO_MANY_POSTS: "That's a lot in one hour. Give it a little while, then post this again.",
  TOO_MANY_REQUESTS: "That's a lot of clicks. Wait a minute, then try again.",
  INTERNAL_ERROR: "Something broke on our side.",
  UNAVAILABLE: "We're having trouble right now. Anything already on your laptop still works, so keep fixing.",
};

/** Throw this anywhere to answer with one of the errors in the contract. */
export class Refusal extends Error {
  constructor(readonly code: ErrorCode) {
    super(code);
  }
}

/** The database's own words. Drizzle's message can also have the values in it, and those can be what someone wrote. */
function reasonOf(error: Error): string {
  if (error.cause instanceof Error) return reasonOf(error.cause);
  return error instanceof DrizzleQueryError ? "Query failed" : error.message;
}

export const isTaken = (error: unknown, column: string) => error instanceof Error && reasonOf(error).includes(`UNIQUE constraint failed: ${column}`);

export function codeFor(error: Error): ErrorCode {
  if (error instanceof Refusal) return error.code;
  if (error instanceof HTTPException && error.status < 500) return "INVALID_INPUT";
  const reason = reasonOf(error);
  return reason.includes("D1_") && !/SQLITE_(ERROR|CONSTRAINT)/.test(reason) ? "UNAVAILABLE" : "INTERNAL_ERROR";
}

export function logProblem(error: Error, c: Context<App>) {
  const code = codeFor(error);
  const requestId = c.get("requestId");
  if (errorStatus[code] >= 500) {
    const where = error instanceof DrizzleQueryError ? undefined : error.stack?.split("\n")[1]?.trim();
    log("broke", { requestId, code, reason: reasonOf(error), where });
  } else if (errorStatus[code] === 403 || errorStatus[code] === 429) log("refused", { requestId, code, path: c.req.path, userId: c.get("user")?.id });
}

export function onError(error: Error, c: Context<App>) {
  logProblem(error, c);
  const code = codeFor(error);
  return c.json<ErrorReply>({ error: { code, message: messages[code], requestId: c.get("requestId") } }, errorStatus[code]);
}
