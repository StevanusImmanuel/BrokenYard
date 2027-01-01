import { clock, completionCode, me, startReply, submitReply } from "contract";
import { expect, test } from "vitest";
import { cases } from "../src/cases";
import { progress, userBadge } from "../src/db/schema";
import { db, errorOf, signIn } from "./yard";

type Asker = Awaited<ReturnType<typeof signIn>>;
const { salt } = cases[0]!;
const start = async (who: Asker) => startReply.parse(await (await who("/api/cases/01/session", { method: "POST" })).json());
const submit = (who: Asker, code: string) => who("/api/cases/01/submit", { method: "POST", body: { code } });
const readMe = async (who: Asker) => me.parse(await (await who("/api/me")).json());
const rightCode = async (who: Asker) => completionCode((await start(who)).sessionCode, "01", salt);

test("starting a case gives a code, and the same one every time", async () => {
  const rani = await signIn("rani");
  const first = await start(rani);
  expect(first.download).toBe("/app/downloads/01-shop-down-after-update.zip");
  expect(await start(rani)).toEqual(first);
  expect((await start(await signIn("dimas"))).sessionCode).not.toBe(first.sessionCode);
  expect((await readMe(rani)).progress).toMatchObject([{ caseId: "01", status: "in_progress", hintsOpened: 0, finishedAt: null, lesson: null }]);
});

test("cases that aren't ready, or don't exist, can't be started", async () => {
  const rani = await signIn("rani");
  for (const id of ["21", "99", "nope"]) expect(await errorOf(rani(`/api/cases/${id}/session`, { method: "POST" })), id).toBe("NOT_FOUND");
  expect(await errorOf(submit(rani, "K01-AAAA-AAAA"))).toBe("NOT_FOUND");
});

test("the right code solves it and gives the badge once", async () => {
  const rani = await signIn("rani");
  const code = await rightCode(rani);
  const typed = ` ${code.toLowerCase().replaceAll("-", " ")} `;
  expect(submitReply.parse(await (await submit(rani, typed)).json())).toEqual({ status: "solved", solvedCount: 1, newBadges: ["first-bolt"], ms: null, isBest: false, hints: 0 });
  expect(await (await submit(rani, code)).json()).toEqual({ status: "solved", solvedCount: 1, newBadges: [], ms: null, isBest: false, hints: 0 });
  const after = await readMe(rani);
  expect(after.progress[0]).toMatchObject({ status: "solved", lesson: expect.any(String), finishedAt: expect.any(String) });
  expect(after.badges).toHaveLength(1);
});

test("sending the right code twice at once still gives one badge", async () => {
  const rani = await signIn("rani");
  const code = await rightCode(rani);
  const replies = await Promise.all([submit(rani, code), submit(rani, code)]);
  const badges = (await Promise.all(replies.map(async (r) => submitReply.parse(await r.json()).newBadges))).flat();
  expect(badges).toEqual(["first-bolt"]);
  expect(await db.$count(userBadge)).toBe(1);
});

test("someone else's code is a wrong code, and half a code isn't one", async () => {
  const rani = await signIn("rani");
  const dimas = await signIn("dimas");
  await start(rani);
  expect(await errorOf(submit(rani, await rightCode(dimas)))).toBe("CODE_MISMATCH");
  expect(await errorOf(submit(rani, "K01-AB"))).toBe("INVALID_INPUT");
  expect((await db.select().from(progress))[0]!.wrongCodes).toBe(1);
});

test("ten wrong codes lock it for ten minutes, for you alone", async () => {
  const rani = await signIn("rani");
  const code = await rightCode(rani);
  const wrong = await Promise.all(Array.from({ length: 10 }, () => errorOf(submit(rani, "K01-AAAA-AAAA"))));
  expect(new Set(wrong)).toEqual(new Set(["CODE_MISMATCH"]));
  expect(await errorOf(submit(rani, code))).toBe("TOO_MANY_ATTEMPTS");
  const [row] = await db.select().from(progress);
  expect(row!.lockedUntil!.getTime() - Date.now()).toBeGreaterThan(9 * 60_000);
  expect((await rani("/api/cases/01/hints/1", { method: "POST" })).status).toBe(200);
  const dimas = await signIn("dimas");
  expect((await submit(dimas, await rightCode(dimas))).status).toBe(200);

  // Once it's over, you start counting from one again.
  await db.update(progress).set({ lockedUntil: new Date(Date.now() - 1) });
  expect(await errorOf(submit(rani, "K01-AAAA-AAAA"))).toBe("CODE_MISMATCH");
  expect((await submit(rani, code)).status).toBe(200);
});

test("the debrief stays shut until you solve it or give up", async () => {
  const rani = await signIn("rani");
  expect(await errorOf(rani("/api/cases/01/debrief"))).toBe("NOT_FOUND");
  const code = await rightCode(rani);
  expect(await errorOf(rani("/api/cases/01/debrief"))).toBe("CASE_LOCKED");
  expect(await (await rani("/api/cases/01/give-up", { method: "POST" })).json()).toEqual({ status: "gave_up" });
  expect(await (await rani("/api/cases/01/debrief")).json()).toMatchObject({ lesson: expect.any(String), what: expect.any(String) });
  expect((await readMe(rani)).progress[0]).toMatchObject({ status: "gave_up", lesson: expect.any(String) });
  // You can still solve it after that, but not un-solve it.
  await submit(rani, code);
  expect(await (await rani("/api/cases/01/give-up", { method: "POST" })).json()).toEqual({ status: "solved" });
  expect((await readMe(rani)).progress[0]!.status).toBe("solved");
  expect((await db.select().from(progress))[0]!.gaveUpAt).not.toBeNull();
});

test("hints only count up, only exist if they exist, and stop counting once it's solved", async () => {
  const rani = await signIn("rani");
  const code = await rightCode(rani);
  const hint = (no: number) => rani(`/api/cases/01/hints/${no}`, { method: "POST" });
  await hint(2);
  await hint(1);
  expect((await readMe(rani)).progress[0]!.hintsOpened).toBe(2);
  for (const no of [0, 4]) expect(await errorOf(hint(no))).toBe("NOT_FOUND");
  await submit(rani, code);
  await hint(3);
  expect((await readMe(rani)).progress[0]!.hintsOpened).toBe(2);
});

const run = async (who: Asker, isRunning: boolean) => clock.parse(await (await who("/api/cases/01/clock", { method: "PUT", body: { isRunning } })).json());
/** Makes it look like the clock started this long ago. */
const startedAgo = (ms: number) => db.update(progress).set({ clockSince: new Date(Date.now() - ms) });
const solve = async (who: Asker) => submitReply.parse(await (await submit(who, await rightCode(who))).json());

test("the clock adds up across pauses, and only runs while there's something to fix", async () => {
  const rani = await signIn("rani");
  expect(await errorOf(rani("/api/cases/01/clock", { method: "PUT", body: { isRunning: true } }))).toBe("NOT_FOUND");
  await start(rani);
  expect((await readMe(rani)).progress[0]!.clock).toEqual({ ms: 0, isRunning: false });
  expect((await run(rani, true)).isRunning).toBe(true);
  await startedAgo(60_000);
  // Starting it twice doesn't start it over.
  expect((await run(rani, true)).ms).toBeGreaterThanOrEqual(60_000);
  await Promise.all([run(rani, false), run(rani, false)]);
  const paused = await run(rani, false);
  expect(paused.ms).toBeGreaterThanOrEqual(60_000);
  expect(paused.ms).toBeLessThan(62_000);
  await run(rani, true);
  await startedAgo(30_000);
  const { ms, isBest } = await solve(rani);
  expect(ms).toBeGreaterThanOrEqual(90_000);
  expect(ms).toBeLessThan(93_000);
  expect(isBest).toBe(true);
  expect(await run(rani, true)).toEqual({ ms, isRunning: false });
  expect((await readMe(rani)).progress[0]!.bestMs).toBe(ms);
});

test("doing it again keeps what you earned, and remembers your fastest", async () => {
  const rani = await signIn("rani");
  await start(rani);
  const again = (method = "POST") => rani("/api/cases/01/again", { method });
  expect(await errorOf(again())).toBe("CASE_LOCKED");
  const round = async (ms: number) => {
    await run(rani, true);
    await startedAgo(ms);
    return solve(rani);
  };
  await round(60_000);
  const first = await readMe(rani);

  await again();
  expect((await readMe(rani)).progress[0]).toMatchObject({ status: "solved", isAgain: true, clock: { ms: 0, isRunning: false }, finishedAt: first.progress[0]!.finishedAt });
  expect(await round(90_000)).toMatchObject({ isBest: false, newBadges: [] });
  await again();
  expect(await round(20_000)).toMatchObject({ isBest: true });
  const after = (await readMe(rani)).progress[0]!;
  expect(after).toMatchObject({ isAgain: false, finishedAt: first.progress[0]!.finishedAt });
  expect(after.bestMs).toBeLessThan(23_000);

  await again();
  await again("DELETE");
  expect((await readMe(rani)).progress[0]).toMatchObject({ isAgain: false, status: "solved", bestMs: after.bestMs });
});

test("typing in the answer you were shown isn't a record", async () => {
  const rani = await signIn("rani");
  await start(rani);
  await run(rani, true);
  await rani("/api/cases/01/give-up", { method: "POST" });
  expect(await run(rani, true)).toMatchObject({ isRunning: false });
  expect(await solve(rani)).toMatchObject({ ms: null, isBest: false });
  expect((await readMe(rani)).progress[0]!.bestMs).toBeNull();
});

test("hints are counted for every go, and the first one decides about the badge", async () => {
  const rani = await signIn("rani");
  const hint = (no: number) => rani(`/api/cases/01/hints/${no}`, { method: "POST" });
  const again = (method = "POST") => rani("/api/cases/01/again", { method });
  const mine = async () => (await readMe(rani)).progress[0]!;
  await start(rani);
  await hint(3);
  expect(await solve(rani)).toMatchObject({ hints: 3 });

  await again();
  expect(await mine()).toMatchObject({ hintsOpened: 3, hintsThisTime: 0 });
  expect(await solve(rani)).toMatchObject({ hints: 0 });
  expect(await mine()).toMatchObject({ hintsOpened: 3, hintsThisTime: 0 });

  // One you drop doesn't change the last one you finished.
  await again();
  await hint(2);
  expect(await mine()).toMatchObject({ hintsThisTime: 2 });
  await again("DELETE");
  expect(await mine()).toMatchObject({ hintsOpened: 3, hintsThisTime: 0 });
});

test("two accounts in the same browser keep their own progress", async () => {
  const [first, second] = [await signIn("first"), await signIn("second")];
  await start(first);
  await first("/api/cases/01/hints/3", { method: "POST" });
  await solve(first);
  await start(second);
  expect(await solve(second)).toMatchObject({ hints: 0, newBadges: ["first-bolt"] });
  expect((await readMe(second)).progress).toMatchObject([{ hintsOpened: 0 }]);
});

test("the wall fills up along the way, and looking at the answer isn't No Peeking", async () => {
  const [rani, peeker] = [await signIn("rani"), await signIn("peeker")];
  const solveAs = async (who: Asker, id: string) => {
    const { sessionCode } = startReply.parse(await (await who(`/api/cases/${id}/session`, { method: "POST" })).json());
    if (who === peeker) await who(`/api/cases/${id}/give-up`, { method: "POST" });
    const code = await completionCode(sessionCode, id, cases.find((one) => one.id === id)!.salt);
    return submitReply.parse(await (await who(`/api/cases/${id}/submit`, { method: "POST", body: { code } })).json()).newBadges;
  };
  const earned = { rani: [] as string[][], peeker: [] as string[][] };
  for (const { id } of cases) {
    earned.rani.push(await solveAs(rani, id));
    earned.peeker.push(await solveAs(peeker, id));
  }
  expect(earned.rani).toEqual([["first-bolt"], [], [], [], ["hands-dirty", "no-peeking"], [], ["basics-done"], [], [], ["halfway-there"], [], [], [], [], ["past-the-middle"], [], [], [], [], ["night-shift", "workshop-chief"]]);
  expect(earned.peeker).toEqual([["first-bolt"], [], [], [], ["hands-dirty"], [], ["basics-done"], [], [], ["halfway-there"], [], [], [], [], ["past-the-middle"], [], [], [], [], ["night-shift", "workshop-chief"]]);
  expect((await readMe(peeker)).progress[0]).toMatchObject({ status: "solved", gaveUp: true });
  // Forty cases from start to finish, so it gets more time.
}, 30_000);
