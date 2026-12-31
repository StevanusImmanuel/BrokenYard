// The community half of the pretend API. Everyone in here is made up.
import { editBody, errorStatus, newQuestion, newReply, newReport, type Discussion, type ErrorCode, type Me } from "contract";

const KEY = "pretend-community";
const hours = (n: number) => new Date(Date.now() - n * 3_600_000).toISOString();
const dimas = { username: "dimas-w", displayName: "Dimas" };
const ayu = { username: "ayu", displayName: "Ayu L." };
const tom = { username: "tomk", displayName: "Tom K." };

export const sampleQuestions: Discussion[] = [
  {
    id: "q1", caseId: "01", title: "The shop says connection refused, but the database is running", author: dimas, createdAt: hours(5), editedAt: null, isMine: false, hasSpoiler: false, acceptedReplyId: null,
    body: "**How far I got**\nIt runs, but I can't find what's wrong\n\n**What I tried**\nI restarted everything twice and ran `docker compose ps`. Both containers say they're running.\n\n**The error**\n```\nError: connect ECONNREFUSED 127.0.0.1:5432\n    at TCPConnectWrap.afterConnect\n```",
    replies: [{ id: "r1", author: ayu, body: "Look closely at the address in that error. Who is it trying to call?", hasSpoiler: false, createdAt: hours(3), editedAt: null, isMine: false }],
  },
  {
    id: "q2", caseId: "01", title: "Do I have to rebuild after I change docker-compose.yml?", author: tom, createdAt: hours(52), editedAt: null, isMine: false, hasSpoiler: false, acceptedReplyId: "r3",
    body: "**How far I got**\nI found it, but my fix doesn't work\n\n**What I tried**\nI changed the file and refreshed the page. Nothing happened.",
    replies: [
      { id: "r2", author: dimas, body: "I had the same thing. Saving the file isn't enough.", hasSpoiler: false, createdAt: hours(50), editedAt: null, isMine: false },
      { id: "r3", author: ayu, body: "No rebuild needed. Run `docker compose up -d` again and Compose recreates whatever changed.\n\n- `restart` keeps the old settings\n- `up -d` picks up the new ones", hasSpoiler: true, createdAt: hours(49), editedAt: null, isMine: false },
    ],
  },
  { id: "q3", caseId: "01", title: "Port 8080 is already taken on my laptop", author: null, createdAt: hours(120), editedAt: null, isMine: false, hasSpoiler: false, acceptedReplyId: null, body: "**How far I got**\nIt won't start\n\n**What I tried**\nI looked for another Docker container, but there isn't one.", replies: [] },
];

const read = () => JSON.parse(sessionStorage.getItem(KEY) ?? JSON.stringify(sampleQuestions)) as Discussion[];
const write = (list: Discussion[]) => sessionStorage.setItem(KEY, JSON.stringify(list));
const refuse = (code: ErrorCode) => Response.json({ error: { code, message: code, requestId: "req_pretend" } }, { status: errorStatus[code] });

export function answerCommunity(address: string, request: RequestInit, me: Me): Response {
  const { pathname, searchParams } = new URL(address, location.origin);
  const [, , kind, id, action] = pathname.split("/");
  const list = read();
  const now = new Date().toISOString();
  const author = { username: me.username, displayName: me.displayName };
  const sent: unknown = request.body ? JSON.parse(String(request.body)) : {};

  if (kind === "reports") return newReport.safeParse(sent).success ? Response.json({}) : refuse("INVALID_INPUT");

  if (kind === "discussions" && !id) {
    if (request.method === "POST") {
      const question = newQuestion.safeParse(sent);
      if (!question.success) return refuse("INVALID_INPUT");
      const made: Discussion = { id: `q${Date.now()}`, ...question.data, author, createdAt: now, editedAt: null, isMine: true, acceptedReplyId: null, replies: [] };
      write([made, ...list]);
      return Response.json({ id: made.id });
    }
    const words = (searchParams.get("q") ?? "").toLowerCase().split(/\s+/).filter(Boolean);
    const found = list.filter(
      (q) =>
        (!searchParams.get("case") || q.caseId === searchParams.get("case")) &&
        (!searchParams.get("waiting") || !q.acceptedReplyId) &&
        words.every((word) => `${q.title} ${q.body}`.toLowerCase().includes(word)),
    );
    const questions = found.map((q) => ({ id: q.id, caseId: q.caseId, title: q.title, author: q.author, createdAt: q.createdAt, replies: q.replies.length, isAnswered: q.acceptedReplyId !== null }));
    return Response.json({ questions, next: null });
  }

  const question = list.find((q) => (kind === "discussions" ? q.id === id : q.replies.some((r) => r.id === id)));
  if (!question) return refuse("NOT_FOUND");
  if (request.method === "GET") return Response.json(question);

  if (kind === "discussions" && action === "replies") {
    const reply = newReply.safeParse(sent);
    if (!reply.success) return refuse("INVALID_INPUT");
    question.replies.push({ id: `r${Date.now()}`, ...reply.data, author, createdAt: now, editedAt: null, isMine: true });
  } else if (kind === "discussions" && action === "accepted") {
    if (!question.isMine) return refuse("NOT_ALLOWED");
    question.acceptedReplyId = (sent as { replyId: string | null }).replyId;
  } else {
    const post = kind === "discussions" ? question : question.replies.find((r) => r.id === id)!;
    if (!post.isMine) return refuse("NOT_ALLOWED");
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
  write(list);
  return Response.json({});
}
