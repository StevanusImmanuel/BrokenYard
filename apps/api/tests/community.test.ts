import { completionCode, discussion as discussionReply, me, overview, pass, questionPage, reportPage, suspendedPeople, type Discussion } from "contract";
import { getTableName, is } from "drizzle-orm";
import { SQLiteTable } from "drizzle-orm/sqlite-core";
import { expect, test } from "vitest";
import { cases } from "../src/cases";
import * as schema from "../src/db/schema";
import { discussion, report, session } from "../src/db/schema";
import { db, errorOf, logs, signIn, signInAdmin } from "./yard";

type Asker = Awaited<ReturnType<typeof signIn>>;
const post = async (who: Asker, title = "Why can't it find the database?") =>
  ((await (await who("/api/discussions", { method: "POST", body: { caseId: "01", title, body: "I restarted it. 100% stuck.", hasSpoiler: false } })).json()) as { id: string }).id;
const answer = async (who: Asker, id: string, body = "Try the service name") => ((await (await who(`/api/discussions/${id}/replies`, { method: "POST", body: { body, hasSpoiler: true } })).json()) as { id: string }).id;
const read = async (who: Asker, id: string): Promise<Discussion> => discussionReply.parse(await (await who(`/api/discussions/${id}`)).json());
const list = async (who: Asker, query = "") => questionPage.parse(await (await who(`/api/discussions${query}`)).json());
const reportIt = (who: Asker, targetId: string, reason = "spam", targetType = "reply") => who("/api/reports", { method: "POST", body: { targetType, targetId, reason } });
const reported = async (who: Asker, status = "waiting") => reportPage.parse(await (await who(`/api/moderation/reports?status=${status}`)).json()).posts;
const decide = (who: Asker, targetId: string, decision: string, targetType = "reply") => who("/api/moderation/posts", { method: "PATCH", body: { targetType, targetId, decision } });

test("ask, answer, pick what worked, and it counts for whoever helped", async () => {
  const [rani, dimas] = [await signIn("rani", { name: "Rani" }), await signIn("dimas")];
  const id = await post(rani);
  const first = await answer(dimas, id);
  const own = await answer(rani, id, "Found it myself");
  expect(await read(dimas, id)).toMatchObject({ author: { username: "rani", displayName: "Rani", isAdmin: false }, isMine: false, acceptedReplyId: null, replies: [{ id: first, hasSpoiler: true, isMine: true }, { id: own }] });
  const pick = (who: Asker, replyId: string | null) => who(`/api/discussions/${id}/accepted`, { method: "PUT", body: { replyId } });
  expect(await errorOf(pick(dimas, first))).toBe("NOT_ALLOWED");
  expect(await errorOf(pick(rani, "made-up"))).toBe("NOT_FOUND");
  await pick(rani, own);
  expect(me.parse(await (await rani("/api/me")).json()).bestAnswers).toBe(0);
  await pick(rani, first);
  expect(me.parse(await (await dimas("/api/me")).json()).bestAnswers).toBe(1);
  expect((await list(rani)).questions).toMatchObject([{ id, replies: 2, isAnswered: true }]);
  await dimas(`/api/replies/${first}`, { method: "DELETE" });
  expect(await read(rani, id)).toMatchObject({ acceptedReplyId: null, replies: [{ id: own }] });
});

test("you can only change what you wrote", async () => {
  const [rani, dimas, boss] = [await signIn("rani"), await signIn("dimas"), await signInAdmin()];
  const id = await post(rani);
  const replyId = await answer(rani, id);
  for (const path of [`/api/discussions/${id}`, `/api/replies/${replyId}`]) {
    for (const who of [dimas, boss]) expect(await errorOf(who(path, { method: "PATCH", body: { body: "Hacked" } }))).toBe("NOT_ALLOWED");
    expect(await errorOf(dimas(path, { method: "DELETE" }))).toBe("NOT_ALLOWED");
    expect((await rani(path, { method: "PATCH", body: { body: "Better words" } })).status).toBe(200);
  }
  expect(await read(dimas, id)).toMatchObject({ body: "Better words", editedAt: expect.any(String), replies: [{ body: "Better words" }] });
  await rani(`/api/discussions/${id}`, { method: "DELETE" });
  expect(await errorOf(rani(`/api/discussions/${id}`))).toBe("NOT_FOUND");
});

test("an admin can delete anything, also what nobody reported or is hidden already", async () => {
  const [rani, dimas, boss] = [await signIn("rani"), await signIn("dimas"), await signInAdmin()];
  const id = await post(rani);
  const [picked, other] = [await answer(dimas, id), await answer(dimas, id, "Buy now")];
  await rani(`/api/discussions/${id}/accepted`, { method: "PUT", body: { replyId: picked } });
  await boss("/api/moderation/posts", { method: "PATCH", body: { targetType: "reply", targetId: other, decision: "hide" } });
  for (const replyId of [picked, other]) expect((await boss(`/api/replies/${replyId}`, { method: "DELETE" })).status).toBe(200);
  expect(await read(rani, id)).toMatchObject({ acceptedReplyId: null, replies: [] });
  await reportIt(dimas, id, "spam", "discussion");
  expect((await boss(`/api/discussions/${id}`, { method: "DELETE" })).status).toBe(200);
  expect(await errorOf(rani(`/api/discussions/${id}`))).toBe("NOT_FOUND");
  expect(await reported(boss)).toEqual([]);
  expect(await errorOf(boss(`/api/discussions/${id}`, { method: "DELETE" }))).toBe("NOT_FOUND");
});

test("search takes any characters as plain text, and filters add up", async () => {
  const rani = await signIn("rani");
  const id = await post(rani, "What does 50%_off mean here?");
  await post(rani);
  const found = async (q: string) => (await list(rani, `?q=${encodeURIComponent(q)}`)).questions.map((one) => one.id);
  expect(await found("50%_OFF")).toEqual([id]);
  expect(await found("%")).toHaveLength(2);
  expect(await found("' OR 1=1 --")).toEqual([]);
  expect((await list(rani, "?case=02")).questions).toEqual([]);
  expect((await list(rani, "?case=01&waiting=1&q=stuck")).questions).toHaveLength(2);
  for (const query of ["?case=1", "?waiting=yes", "?cursor=nope"]) expect(await errorOf(rani(`/api/discussions${query}`)), query).toBe("INVALID_INPUT");
});

test("long lists come in pages, with nothing twice or missing", async () => {
  const rani = await signIn("rani");
  // The same moment for all of them, so the order has to come from more than the time.
  const createdAt = new Date();
  for (let i = 0; i < 45; i += 10) await db.insert(discussion).values(Array.from({ length: Math.min(10, 45 - i) }, (_, n) => ({ id: `q${i + n}`, caseId: "01", title: "t", body: "b", hasSpoiler: false, createdAt })));
  const seen: string[] = [];
  let next: string | null = null;
  do {
    const page: Awaited<ReturnType<typeof list>> = await list(rani, next ? `?cursor=${next}` : "");
    seen.push(...page.questions.map((one) => one.id));
    next = page.next;
  } while (next);
  expect(seen).toHaveLength(45);
  expect(new Set(seen).size).toBe(45);
});

test("five questions in an hour is the most", async () => {
  const rani = await signIn("rani");
  for (let i = 0; i < 5; i += 1) await post(rani);
  const sixth = await rani("/api/discussions", { method: "POST", body: { caseId: "01", title: "One more question", body: "x", hasSpoiler: false } });
  expect(await errorOf(sixth)).toBe("TOO_MANY_POSTS");
  await db.update(discussion).set({ createdAt: new Date(Date.now() - 61 * 60_000) });
  expect(await post(rani)).toBeTruthy();
});

test("extra fields and cases that aren't open are refused", async () => {
  const rani = await signIn("rani");
  const body = { caseId: "01", title: "A fine question", body: "x", hasSpoiler: false };
  expect(await errorOf(rani("/api/discussions", { method: "POST", body: { ...body, authorId: "someone" } }))).toBe("INVALID_INPUT");
  expect(await errorOf(rani("/api/discussions", { method: "POST", body: { ...body, caseId: "21" } }))).toBe("NOT_FOUND");
  expect(await errorOf(rani("/api/me", { method: "PATCH", body: { displayName: "R", username: "rani", bio: null, role: "admin" } }))).toBe("INVALID_INPUT");
});

test("usernames are one of a kind, and some are taken from the start", async () => {
  const rani = await signIn("rani");
  await signIn("dimas");
  const rename = (username: string) => rani("/api/me", { method: "PATCH", body: { displayName: "Rani", username, bio: "" } });
  for (const name of ["dimas", "admin"]) expect(await errorOf(rename(name)), name).toBe("USERNAME_TAKEN");
  expect(me.parse(await (await rename("rani")).json())).toMatchObject({ username: "rani", bio: null });
});

test("deleting your account takes your posts along, and leaves everyone else's", async () => {
  const [rani, dimas] = [await signIn("rani"), await signIn("dimas")];
  const id = await post(rani);
  await answer(dimas, id);
  const theirs = await post(dimas);
  const [gone, stays] = [await answer(rani, theirs), await answer(dimas, theirs, "Mine stays")];
  await dimas(`/api/discussions/${theirs}/accepted`, { method: "PUT", body: { replyId: gone } });
  const reply = await rani("/api/me", { method: "DELETE" });
  expect(reply.headers.getSetCookie().join()).toMatch(/session_token=;/);
  expect(await errorOf(rani("/api/me"))).toBe("SIGN_IN_REQUIRED");
  expect(await errorOf(dimas(`/api/discussions/${id}`))).toBe("NOT_FOUND");
  // The answer that worked is gone, so the question needs one again.
  expect(await read(dimas, theirs)).toMatchObject({ acceptedReplyId: null, replies: [{ id: stays }] });
  expect((await list(dimas)).questions).toMatchObject([{ id: theirs, replies: 1, isAnswered: false }]);
});

const solve = async (who: Asker, id = "01") => {
  const { sessionCode } = (await (await who(`/api/cases/${id}/session`, { method: "POST" })).json()) as { sessionCode: string };
  const code = await completionCode(sessionCode, id, cases.find((one) => one.id === id)!.salt);
  expect((await who(`/api/cases/${id}/submit`, { method: "POST", body: { code } })).status).toBe(200);
};

test("everyone in the community has a pass, with nothing private on it", async () => {
  const photo = "https://avatars.githubusercontent.com/u/42?v=4";
  const [rani, dimas, boss] = [await signIn("rani", { name: "Rani", avatar_url: photo }), await signIn("dimas", { avatar_url: "https://evil.example/track.png" }), await signInAdmin()];
  await rani("/api/me", { method: "PATCH", body: { displayName: "Rani", username: "rani", bio: "I break things for a living." } });
  await solve(rani);
  const seen = pass.parse(await (await dimas("/api/people/rani")).json());
  // strictObject refuses anything extra, and this says it out loud: no email, no codes, no progress.
  expect(seen).toEqual({ username: "rani", displayName: "Rani", bio: "I break things for a living.", photo, joinedAt: expect.any(String), isAdmin: false, solved: 1, bestAnswers: 0, badges: [{ id: "first-bolt", earnedAt: expect.any(String) }] });
  expect(pass.parse(await (await rani("/api/people/boss")).json())).toMatchObject({ isAdmin: true, solved: 0, badges: [] });
  expect(pass.parse(await (await rani("/api/people/dimas")).json()).photo).toBeNull();
  expect(me.parse(await (await rani("/api/me")).json()).photo).toBe(photo);
  expect(await errorOf(rani("/api/people/nobody"))).toBe("NOT_FOUND");

  await boss("/api/moderation/users/dimas", { method: "PATCH", body: { status: "suspended" } });
  expect(await errorOf(rani("/api/people/dimas"))).toBe("NOT_FOUND");
  expect((await boss("/api/people/dimas")).status).toBe(200);
});

test("after deleting an account, nothing in any table still points to it", async () => {
  const [rani, dimas] = [await signIn("rani", { id: 424242, name: "Rani Putri", email: "secret@rani.example", avatar_url: "https://avatars.githubusercontent.com/u/424242" }), await signIn("dimas")];
  await rani("/api/me", { method: "PATCH", body: { displayName: "Rani Putri", username: "rani-fixes", bio: "Only about me" } });
  await solve(rani);
  const own = await post(rani);
  const theirs = await post(dimas);
  const helped = await answer(rani, theirs);
  await dimas(`/api/discussions/${theirs}/accepted`, { method: "PUT", body: { replyId: helped } });
  await reportIt(rani, theirs, "spam", "discussion");
  // Another browser where they're still signed in.
  const elsewhere = await signIn("rani", { id: 424242, email: "secret@rani.example" });
  const [{ id } = { id: "" }] = (await db.select().from(schema.user)).filter((one) => one.username === "rani-fixes");
  const everyRow = async () => {
    const tables = Object.values(schema).filter((one) => is(one, SQLiteTable)) as SQLiteTable[];
    return Object.fromEntries(await Promise.all(tables.map(async (table) => [getTableName(table), JSON.stringify(await db.select().from(table))] as const)));
  };
  const traces = [id, "424242", "rani", "Rani", "Only about me"];
  const before = await everyRow();
  for (const table of ["user", "account", "session", "progress", "user_badge", "discussion", "reply", "report"]) expect(traces.some((trace) => before[table]!.includes(trace)), table).toBe(true);

  await rani("/api/me", { method: "DELETE" });
  const after = await everyRow();
  for (const [table, rows] of Object.entries(after)) for (const trace of traces) expect(rows, `${trace} in ${table}`).not.toContain(trace);
  expect(await errorOf(elsewhere("/api/me"))).toBe("SIGN_IN_REQUIRED");
  expect(await errorOf(dimas("/api/people/rani-fixes"))).toBe("NOT_FOUND");
  // Nothing without an owner stays behind either.
  expect(await db.select().from(schema.discussion)).toMatchObject([{ id: theirs, acceptedReplyId: null }]);
  expect(await db.select().from(schema.reply)).toEqual([]);
  expect(await errorOf(dimas(`/api/discussions/${own}`))).toBe("NOT_FOUND");

  // Coming back starts from nothing.
  const again = await signIn("rani", { id: 424242, email: "secret@rani.example" });
  expect(me.parse(await (await again("/api/me")).json())).toMatchObject({ username: "rani", bio: null, progress: [], badges: [], bestAnswers: 0 });
});

test("reports add up per post, with leaked passwords first", async () => {
  const [rani, dimas, tom, boss] = [await signIn("rani"), await signIn("dimas"), await signIn("tom"), await signInAdmin()];
  const id = await post(rani);
  const [spam, leak] = [await answer(dimas, id, "Buy now"), await answer(dimas, id, "TOKEN=1")];
  await reportIt(rani, spam);
  await reportIt(rani, spam, "rude");
  await reportIt(tom, spam);
  await reportIt(tom, leak, "secret");
  await reportIt(tom, id, "rude", "discussion");
  expect(await db.$count(report)).toBe(4);
  expect(await errorOf(reportIt(dimas, spam))).toBe("NOT_ALLOWED");
  expect(await errorOf(reportIt(dimas, "made-up"))).toBe("NOT_FOUND");
  const posts = await reported(boss);
  expect(posts).toMatchObject([{ targetId: leak, body: "TOKEN=1" }, { targetId: spam, reasons: { spam: 2 }, author: { username: "dimas" }, questionId: id }, { targetId: id, targetType: "discussion", reasons: { rude: 1 } }]);
  expect(JSON.stringify(posts)).not.toContain("tom");
  expect(me.parse(await (await boss("/api/me")).json()).reportsWaiting).toBe(3);
  expect(me.parse(await (await rani("/api/me")).json()).reportsWaiting).toBe(0);
});

test("a hidden reply is empty for everyone but admins, and can come back", async () => {
  const [rani, dimas, boss] = [await signIn("rani"), await signIn("dimas"), await signInAdmin()];
  const id = await post(rani);
  const spam = await answer(dimas, id, "Buy now");
  await reportIt(rani, spam);
  await decide(boss, spam, "hide");
  for (const who of [rani, dimas]) expect((await read(who, id)).replies[0]).toMatchObject({ isHidden: true, body: "" });
  expect((await read(boss, id)).replies[0]!.body).toBe("Buy now");
  expect((await list(rani)).questions[0]!.replies).toBe(0);
  expect(await errorOf(dimas(`/api/replies/${spam}`, { method: "PATCH", body: { body: "Buy later" } }))).toBe("NOT_FOUND");
  expect(await errorOf(rani(`/api/discussions/${id}/accepted`, { method: "PUT", body: { replyId: spam } }))).toBe("NOT_FOUND");
  expect(await reported(boss)).toEqual([]);
  expect(await reported(boss, "done")).toMatchObject([{ targetId: spam, isHidden: true, decidedAt: expect.any(String) }]);
  await decide(boss, spam, "reopen");
  expect(await reported(boss)).toHaveLength(1);
  expect((await read(rani, id)).replies[0]!.body).toBe("Buy now");
  expect(logs.filter((line) => line.includes("moderated"))).toHaveLength(2);
  expect(logs.join()).not.toContain("Buy");
});

test("a new report about something you kept puts it back on the list", async () => {
  const [rani, dimas, tom, boss] = [await signIn("rani"), await signIn("dimas"), await signIn("tom"), await signInAdmin()];
  const spam = await answer(dimas, await post(rani));
  await reportIt(rani, spam);
  await decide(boss, spam, "keep");
  await new Promise((done) => setTimeout(done, 5));
  await reportIt(rani, spam);
  expect(await reported(boss)).toEqual([]);
  await reportIt(tom, spam);
  expect(await reported(boss)).toMatchObject([{ reasons: { spam: 2 }, decidedAt: null }]);
  expect(await reported(boss, "done")).toEqual([]);
});

test("a hidden question is gone for everyone but admins", async () => {
  const [rani, dimas, boss] = [await signIn("rani"), await signIn("dimas"), await signInAdmin()];
  const id = await post(rani);
  await decide(boss, id, "hide", "discussion");
  expect(await errorOf(rani(`/api/discussions/${id}`))).toBe("NOT_FOUND");
  expect(await errorOf(dimas(`/api/discussions/${id}/replies`, { method: "POST", body: { body: "Hi", hasSpoiler: false } }))).toBe("NOT_FOUND");
  expect((await list(rani, "?q=stuck")).questions).toEqual([]);
  expect((await list(boss)).questions).toHaveLength(1);
  expect(overview.parse(await (await boss("/api/moderation/overview")).json())).toEqual({ waiting: 0, hidden: 1, suspended: 0, unanswered: 0 });
});

test("suspending someone signs them out and keeps them out until you lift it", async () => {
  const [dimas, boss] = [await signIn("dimas", { id: 77 }), await signInAdmin()];
  const set = (name: string, status: string) => boss(`/api/moderation/users/${name}`, { method: "PATCH", body: { status } });
  expect((await set("dimas", "suspended")).status).toBe(200);
  expect(await db.$count(session)).toBe(1);
  expect(await errorOf(dimas("/api/me"))).toBe("SIGN_IN_REQUIRED");
  const back = await signIn("dimas", { id: 77 });
  expect(await errorOf(back("/api/me"))).toBe("ACCOUNT_SUSPENDED");
  const page = await back("/app");
  expect(page.status).toBe(403);
  expect(await page.text()).toContain("/errors/suspended");
  expect(suspendedPeople.parse(await (await boss("/api/moderation/users")).json()).people).toMatchObject([{ username: "dimas" }]);
  await set("dimas", "active");
  expect((await (await signIn("dimas", { id: 77 }))("/api/me")).status).toBe(200);
  expect(await errorOf(set("boss", "suspended"))).toBe("NOT_ALLOWED");
  expect(await errorOf(set("nobody", "suspended"))).toBe("NOT_FOUND");
});

test("three picked answers earn Good Neighbor right away", async () => {
  const [rani, dimas] = [await signIn("rani"), await signIn("dimas")];
  const badges = async () => me.parse(await (await dimas("/api/me")).json()).badges.map(({ id }) => id);
  for (let i = 0; i < 3; i += 1) {
    expect(await badges()).toEqual([]);
    const id = await post(rani);
    await rani(`/api/discussions/${id}/accepted`, { method: "PUT", body: { replyId: await answer(dimas, id) } });
  }
  expect(await badges()).toEqual(["good-neighbor"]);
});
