import type { Clock, Decision, Discussion, ErrorCode, ErrorReply, Me, NewQuestion, NewReply, NewReport, Overview, Pass, ProfileEdit, QuestionPage, ReportPage, StartReply, SubmitReply, SuspendedPeople } from "contract";
import type { Debrief } from "contract/case-content";
import { links } from "./links";

const GIVE_UP_MS = 10_000;

export class ApiError extends Error {
  constructor(readonly code: ErrorCode) {
    super(code);
  }
}

type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

async function ask<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const request: RequestInit = { method, cache: "no-store", signal: AbortSignal.timeout(GIVE_UP_MS) };
  if (method !== "GET") {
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
    location.replace(links.signInEndedOn(location.pathname + location.search));
    return new Promise(() => {});
  }
}

/** The same, for pages that are also open to visitors. Nothing if you're not signed in. */
export const getMeIfSignedIn = () => ask<Me>("GET", "/api/me").catch(() => undefined);

export const signOut = () => ask("POST", "/api/auth/sign-out");
export const saveProfile = (edit: ProfileEdit) => ask<Me>("PATCH", "/api/me", edit);
export const deleteAccount = () => ask("DELETE", "/api/me");
export const startCase = (id: string) => ask<StartReply>("POST", `/api/cases/${id}/session`);
export const submitCode = (id: string, code: string) => ask<SubmitReply>("POST", `/api/cases/${id}/submit`, { code });
export const giveUp = (id: string) => ask("POST", `/api/cases/${id}/give-up`);
export const openHint = (id: string, n: number) => ask("POST", `/api/cases/${id}/hints/${n}`);
export const setClock = (id: string, isRunning: boolean) => ask<Clock>("PUT", `/api/cases/${id}/clock`, { isRunning });
export const tryAgain = (id: string) => ask("POST", `/api/cases/${id}/again`);
export const stopAgain = (id: string) => ask("DELETE", `/api/cases/${id}/again`);
export const getDebrief = (id: string) => ask<Debrief>("GET", `/api/cases/${id}/debrief`);

export interface QuestionFilter {
  caseId: string;
  words: string;
  waiting: boolean;
}
export function getQuestions({ caseId, words, waiting }: QuestionFilter, cursor?: string) {
  const query = new URLSearchParams();
  if (caseId) query.set("case", caseId);
  if (words) query.set("q", words);
  if (waiting) query.set("waiting", "1");
  if (cursor) query.set("cursor", cursor);
  return ask<QuestionPage>("GET", `/api/discussions${query.size ? `?${query}` : ""}`);
}
type Post = "discussion" | "reply";
const postPath = (type: Post, id: string) => `/api/${type === "reply" ? "replies" : "discussions"}/${encodeURIComponent(id)}`;

export const getPass = (username: string) => ask<Pass>("GET", `/api/people/${encodeURIComponent(username)}`);

export const getQuestion = (id: string) => ask<Discussion>("GET", postPath("discussion", id));
export const askQuestion = (question: NewQuestion) => ask<{ id: string }>("POST", "/api/discussions", question);
export const sendReply = (id: string, reply: NewReply) => ask("POST", `${postPath("discussion", id)}/replies`, reply);
export const acceptReply = (id: string, replyId: string | null) => ask("PUT", `${postPath("discussion", id)}/accepted`, { replyId });
export const editPost = (type: Post, id: string, body: string) => ask("PATCH", postPath(type, id), { body });
export const deletePost = (type: Post, id: string) => ask("DELETE", postPath(type, id));
export const sendReport = (report: NewReport) => ask("POST", "/api/reports", report);

// For admins. The API checks that itself on every one of these.
export const getOverview = () => ask<Overview>("GET", "/api/moderation/overview");
export const getReports = (status: "waiting" | "done", cursor?: string) =>
  ask<ReportPage>("GET", `/api/moderation/reports?${new URLSearchParams({ status, ...(cursor && { cursor }) })}`);
export const decide = (decision: Decision) => ask("PATCH", "/api/moderation/posts", decision);
export const getSuspended = () => ask<SuspendedPeople>("GET", "/api/moderation/users");
export const setSuspended = (username: string, suspended: boolean) =>
  ask("PATCH", `/api/moderation/users/${encodeURIComponent(username)}`, { status: suspended ? "suspended" : "active" });
