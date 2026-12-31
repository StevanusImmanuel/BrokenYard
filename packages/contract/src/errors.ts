/** Every error the API can answer with, and its HTTP status. */
export const errorStatus = {
  INVALID_INPUT: 400,
  CODE_MISMATCH: 400,
  SIGN_IN_REQUIRED: 401,
  CASE_LOCKED: 403,
  ACCOUNT_SUSPENDED: 403,
  NOT_ALLOWED: 403,
  NOT_FOUND: 404,
  USERNAME_TAKEN: 409,
  TOO_MANY_ATTEMPTS: 429,
  TOO_MANY_POSTS: 429,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_ERROR: 500,
  UNAVAILABLE: 503,
} as const;

export type ErrorCode = keyof typeof errorStatus;

export interface ErrorReply {
  error: { code: ErrorCode; message: string; requestId: string };
}
