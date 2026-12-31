import type { ErrorCode, ErrorReply, Me, StartReply, SubmitReply } from "contract";
import type { Debrief } from "contract/case-content";
import { links } from "./links";

const GIVE_UP_MS = 10_000;

export class ApiError extends Error {
  constructor(readonly code: ErrorCode) {
    super(code);
  }
}

async function ask<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const request: RequestInit = { method, cache: "no-store", signal: AbortSignal.timeout(GIVE_UP_MS) };
  if (method === "POST") {
    request.headers = { "content-type": "application/json" };
    request.body = JSON.stringify(body ?? {});
  }
  // The dev server has no API, so a pretend one answers. Builds leave this out.
  const reply = import.meta.env.DEV ? await (await import("./pretend-api")).answer(path, request) : await fetch(path, request);
  if (reply.ok) return (await reply.json()) as T;
  const problem = (await reply.json().catch(() => undefined)) as Partial<ErrorReply> | undefined;
  throw new ApiError(problem?.error?.code ?? (reply.status === 401 ? "SIGN_IN_REQUIRED" : "INTERNAL_ERROR"));
}

/** Your account and progress. Without a session, this leaves for the sign-in page and never answers. */
export async function getMe(): Promise<Me> {
  try {
    return await ask<Me>("GET", "/api/me");
  } catch (e) {
    if (!(e instanceof ApiError) || e.code !== "SIGN_IN_REQUIRED") throw e;
    location.replace(links.signInEnded);
    return new Promise(() => {});
  }
}

/** The same, for pages that are also open to visitors. Nothing if you're not signed in. */
export const getMeIfSignedIn = () => ask<Me>("GET", "/api/me").catch(() => undefined);

export const signOut = () => ask("POST", "/api/auth/sign-out");
export const startCase = (id: string) => ask<StartReply>("POST", `/api/cases/${id}/session`);
export const submitCode = (id: string, code: string) => ask<SubmitReply>("POST", `/api/cases/${id}/submit`, { code });
export const giveUp = (id: string) => ask("POST", `/api/cases/${id}/give-up`);
export const openHint = (id: string, n: number) => ask("POST", `/api/cases/${id}/hints/${n}`);
export const getDebrief = (id: string) => ask<Debrief>("GET", `/api/cases/${id}/debrief`);
