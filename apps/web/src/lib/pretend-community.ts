// The community half of the pretend API. Everyone in here is made up.
import { decision, editBody, errorStatus, newQuestion, newReply, newReport, userStatus, type Discussion, type ErrorCode, type Me, type Pass, type ReportedPost, type ReportReason } from "contract";
import { passOf } from "./bench";

/** What's on the passes of these people. Anyone else is new here. */
const about: Record<string, Partial<Pass>> = {
  "dimas-w": { bio: "Backend student in Yogyakarta. I read the logs last, which is usually the problem.", solved: 6, bestAnswers: 1, badges: [{ id: "first-bolt", earnedAt: "2026-12-30T09:00:00.000Z" }, { id: "hands-dirty", earnedAt: "2027-01-01T09:00:00.000Z" }] },
  ayu: { bio: "Ops by day, still ops by night.", solved: 15, bestAnswers: 9, badges: (["first-bolt", "hands-dirty", "halfway-there", "basics-done", "past-the-middle", "good-neighbor"] as const).map((id) => ({ id, earnedAt: "2027-01-01T09:00:00.000Z" })) },
};

const KEY = "pretend-community-2";
const hours = (n: number) => new Date(Date.now() - n * 3_600_000).toISOString();
const dimas = { username: "dimas-w", displayName: "Dimas", isAdmin: false };
const ayu = { username: "ayu", displayName: "Ayu L.", isAdmin: false };
const spam = { username: "cheap-dl", displayName: "Cheap Downloads", isAdmin: false };
const tom = { username: "tomk", displayName: "Tom K.", isAdmin: false };

export const sampleQuestions: Discussion[] = [
  {
    id: "q1", caseId: "01", title: "The shop says connection refused, but the database is running", author: dimas, createdAt: hours(5), editedAt: null, isMine: false, isHidden: false, hasSpoiler: false, acceptedReplyId: null,
    body: "**How far I got**\nIt runs, but I can't find what's wrong\n\n**What I tried**\nI restarted everything twice and ran `docker compose ps`. Both containers say they're running.\n\n**The error**\n```\nError: connect ECONNREFUSED 127.0.0.1:5432\n    at TCPConnectWrap.afterConnect\n```",
    replies: [{ id: "r1", author: ayu, body: "Look closely at the address in that error. Who is it trying to call?", hasSpoiler: false, createdAt: hours(3), editedAt: null, isMine: false, isHidden: false }],
  },
  {
    id: "q2", caseId: "01", title: "Do I have to rebuild after I change docker-compose.yml?", author: tom, createdAt: hours(52), editedAt: null, isMine: false, isHidden: false, hasSpoiler: false, acceptedReplyId: "r3",
    body: "**How far I got**\nI found it, but my fix doesn't work\n\n**What I tried**\nI changed the file and refreshed the page. Nothing happened.",
    replies: [
      { id: "r2", author: dimas, body: "I had the same thing. Saving the file isn't enough.", hasSpoiler: false, createdAt: hours(50), editedAt: null, isMine: false, isHidden: false },
      { id: "r3", author: ayu, body: "No rebuild needed. Run `docker compose up -d` again and Compose recreates whatever changed.\n\n- `restart` keeps the old settings\n- `up -d` picks up the new ones", hasSpoiler: true, createdAt: hours(49), editedAt: null, isMine: false, isHidden: false },
    ],
  },
  { id: "q3", caseId: "01", title: "Port 8080 is already taken on my laptop", author: null, createdAt: hours(120), editedAt: null, isMine: false, isHidden: false, hasSpoiler: false, acceptedReplyId: null, body: "**How far I got**\nIt won't start\n\n**What I tried**\nI looked for another Docker container, but there isn't one.", replies: [
    { id: "r4", author: spam, body: "Get Docker faster at https://cheap-downloads.example, 90% off today!!!", hasSpoiler: false, createdAt: hours(30), editedAt: null, isMine: false, isHidden: false },
    { id: "r5", author: dimas, body: "This is what my env looks like, does yours match?\n\n```\nGITHUB_TOKEN=not-a-real-token-1234\nDB_HOST=localhost\n```", hasSpoiler: false, createdAt: hours(4), editedAt: null, isMine: false, isHidden: false },
  ] },
];

interface Report {
  type: "discussion" | "reply";
  id: string;
  reason: ReportReason;
  at: string;
}
interface Yard {
  questions: Discussion[];
  reports: Report[];
  /** When an admin last decided about a post, by post ID. */
  decided: Record<string, string>;
  suspended: { username: string; displayName: string; since: string }[];
}
const start: Yard = {
  questions: sampleQuestions,
  reports: [
    { type: "reply", id: "r4", reason: "spam", at: hours(29) },
    { type: "reply", id: "r4", reason: "spam", at: hours(20) },
    { type: "reply", id: "r4", reason: "rude", at: hours(11) },
    { type: "reply", id: "r5", reason: "secret", at: hours(3) },
  ],
  decided: {},
  suspended: [],
};

const read = () => JSON.parse(sessionStorage.getItem(KEY) ?? JSON.stringify(start)) as Yard;
const write = (yard: Yard) => sessionStorage.setItem(KEY, JSON.stringify(yard));
const refuse = (code: ErrorCode) => Response.json({ error: { code, message: code, requestId: "req_pretend" } }, { status: errorStatus[code] });

export function answerCommunity(address: string, request: RequestInit, me: Me): Response {
  const { pathname, searchParams } = new URL(address, location.origin);
  const [, , kind, id, action] = pathname.split("/");
  const yard = read();
  const list = yard.questions;
  const isAdmin = me.role === "admin";
  const now = new Date().toISOString();
  const author = { username: me.username, displayName: me.displayName, isAdmin };
  const sent: unknown = request.body ? JSON.parse(String(request.body)) : {};

  if (kind === "people") {
    if (id === me.username) return Response.json(passOf(me));
    const person = [dimas, ayu, spam, tom].find((one) => one.username === id);
    return person ? Response.json({ ...person, bio: null, photo: null, joinedAt: hours(900), solved: 0, bestAnswers: 0, badges: [], ...about[person.username] } satisfies Pass) : refuse("NOT_FOUND");
  }
  if (kind === "moderation") return isAdmin ? moderate(yard, id, action, searchParams, sent) : refuse("NOT_FOUND");

  if (kind === "reports") {
    const report = newReport.safeParse(sent);
    if (!report.success) return refuse("INVALID_INPUT");
    const { targetType: type, targetId, reason } = report.data;
    yard.reports.push({ type, id: targetId, reason, at: now });
    delete yard.decided[targetId];
    write(yard);
    return Response.json({});
  }

  if (kind === "discussions" && !id) {
    if (request.method === "POST") {
      const question = newQuestion.safeParse(sent);
      if (!question.success) return refuse("INVALID_INPUT");
      const made: Discussion = { id: `q${Date.now()}`, ...question.data, author, createdAt: now, editedAt: null, isMine: true, isHidden: false, acceptedReplyId: null, replies: [] };
      list.unshift(made);
      write(yard);
      return Response.json({ id: made.id });
    }
    const words = (searchParams.get("q") ?? "").toLowerCase().split(/\s+/).filter(Boolean);
    const found = list.filter(
      (q) =>
        (isAdmin || !q.isHidden) &&
        (!searchParams.get("case") || q.caseId === searchParams.get("case")) &&
        (!searchParams.get("waiting") || !q.acceptedReplyId) &&
        words.every((word) => `${q.title} ${q.body}`.toLowerCase().includes(word)),
    );
    const questions = found.map((q) => ({ id: q.id, caseId: q.caseId, title: q.title, author: q.author, createdAt: q.createdAt, replies: q.replies.length, isAnswered: q.acceptedReplyId !== null }));
    return Response.json({ questions, next: null });
  }

  const question = list.find((q) => (kind === "discussions" ? q.id === id : q.replies.some((r) => r.id === id)));
  if (!question || (question.isHidden && !isAdmin)) return refuse("NOT_FOUND");
  if (request.method === "GET") return Response.json({ ...question, replies: question.replies.map((r) => (r.isHidden && !isAdmin ? { ...r, body: "" } : r)) });

  if (kind === "discussions" && action === "replies") {
    const reply = newReply.safeParse(sent);
    if (!reply.success) return refuse("INVALID_INPUT");
    question.replies.push({ id: `r${Date.now()}`, ...reply.data, author, createdAt: now, editedAt: null, isMine: true, isHidden: false });
  } else if (kind === "discussions" && action === "accepted") {
    if (!question.isMine) return refuse("NOT_ALLOWED");
    question.acceptedReplyId = (sent as { replyId: string | null }).replyId;
  } else {
    const post = kind === "discussions" ? question : question.replies.find((r) => r.id === id)!;
    if (!post.isMine && !(isAdmin && request.method === "DELETE")) return refuse("NOT_ALLOWED");
    if (request.method === "PATCH") {
      const edit = editBody.safeParse(sent);
      if (!edit.success) return refuse("INVALID_INPUT");
      Object.assign(post, edit.data, { editedAt: now });
    } else if (kind === "discussions") {
      list.splice(list.indexOf(question), 1);
    } else {
      question.replies = question.replies.filter((r) => r.id !== id);
      if (question.acceptedReplyId === id) question.acceptedReplyId = null;
    }
  }
  write(yard);
  return Response.json({});
}

/** Every post somebody reported or an admin decided about, with its reports added up. */
function reported(yard: Yard): ReportedPost[] {
  return yard.questions.flatMap((q) =>
    [{ type: "discussion" as const, post: q }, ...q.replies.map((r) => ({ type: "reply" as const, post: r }))].flatMap(({ type, post }) => {
      const reports = yard.reports.filter((r) => r.id === post.id);
      const decidedAt = yard.decided[post.id] ?? null;
      if (!reports.length && !decidedAt) return [];
      const reasons: ReportedPost["reasons"] = {};
      for (const { reason } of reports) reasons[reason] = (reasons[reason] ?? 0) + 1;
      const { id: targetId, author, body, isHidden, createdAt } = post;
      const isSuspended = yard.suspended.some((p) => p.username === author?.username);
      return [{ targetType: type, targetId, questionId: q.id, questionTitle: q.title, author, isSuspended, body, isHidden, createdAt, reasons, reportedAt: reports.at(-1)?.at ?? decidedAt!, decidedAt }];
    }),
  );
}
export const waitingReports = () => reported(read()).filter((post) => !post.decidedAt).length;

function moderate(yard: Yard, what: string | undefined, name: string | undefined, query: URLSearchParams, sent: unknown): Response {
  const posts = reported(yard);
  const now = new Date().toISOString();
  const everything = yard.questions.flatMap((q) => [q, ...q.replies]);
  if (what === "overview") {
    const count = { waiting: posts.filter((p) => !p.decidedAt).length, hidden: everything.filter((p) => p.isHidden).length, suspended: yard.suspended.length };
    return Response.json({ ...count, unanswered: yard.questions.filter((q) => !q.acceptedReplyId && !q.isHidden).length });
  }
  if (what === "reports") {
    // A leaked password can do harm right now, so those go first.
    const urgent = (p: ReportedPost) => Number(p.reasons.secret !== undefined);
    const waiting = posts.filter((p) => !p.decidedAt).sort((a, b) => urgent(b) - urgent(a) || a.reportedAt.localeCompare(b.reportedAt));
    const done = posts.filter((p) => p.decidedAt).sort((a, b) => b.decidedAt!.localeCompare(a.decidedAt!));
    return Response.json({ posts: query.get("status") === "done" ? done : waiting, next: null });
  }
  if (what === "posts") {
    const made = decision.safeParse(sent);
    const post = made.success && everything.find((p) => p.id === made.data.targetId);
    if (!post) return refuse("NOT_FOUND");
    post.isHidden = made.data.decision === "hide";
    if (made.data.decision === "reopen") delete yard.decided[post.id];
    else yard.decided[post.id] = now;
  } else if (what === "users" && name) {
    const status = userStatus.safeParse(sent);
    const person = everything.find((p) => p.author?.username === name)?.author;
    if (!status.success || !person) return refuse("NOT_FOUND");
    if (person.isAdmin) return refuse("NOT_ALLOWED");
    yard.suspended = yard.suspended.filter((p) => p.username !== name);
    if (status.data.status === "suspended") yard.suspended.push({ username: name, displayName: person.displayName, since: now });
  } else return Response.json({ people: yard.suspended });
  write(yard);
  return Response.json({});
}
