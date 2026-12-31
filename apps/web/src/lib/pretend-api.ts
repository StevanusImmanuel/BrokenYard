// Stands in for the API on the dev server, so pages can be tried from start to finish before it exists.
// Your progress lasts until you close the tab. Add ?sample=first, going, done or admin to an address to start from there.
import { caseFile, completionCode, earnedBadges, errorStatus, profileEdit, type ErrorCode, type Me } from "contract";
import { readDebrief } from "contract/case-content";
import { parse } from "yaml";
import { answerCommunity, waitingReports } from "./pretend-community";
import { samples } from "./samples";

const files = import.meta.glob<string>("../../../../cases/*/case.yaml", { query: "?raw", import: "default", eager: true });
const debriefs = import.meta.glob<string>("../../../../cases/*/content/en/debrief.md", { query: "?raw", import: "default", eager: true });
const cases = Object.entries(files).map(([path, text]) => ({ ...caseFile.parse(parse(text)), debrief: debriefs[path.replace("case.yaml", "content/en/debrief.md")] }));

const KEY = "pretend-account";
let wrong = 0;

function read(): Me {
  const sample = new URLSearchParams(location.search).get("sample");
  if (sample && samples[sample]) {
    write(samples[sample]);
    // Only the first request starts over. After that, this page keeps its own progress.
    history.replaceState(history.state, "", location.pathname);
  }
  return JSON.parse(sessionStorage.getItem(KEY) ?? JSON.stringify(samples.going)) as Me;
}
const write = (me: Me) => sessionStorage.setItem(KEY, JSON.stringify(me));
const refuse = (code: ErrorCode) => Response.json({ error: { code, message: code, requestId: "req_pretend" } }, { status: errorStatus[code] });

export async function answer(path: string, request: RequestInit): Promise<Response> {
  await new Promise((done) => setTimeout(done, 350));
  const me = read();
  if (path === "/api/me") {
    if (request.method === "PATCH") {
      const edit = profileEdit.safeParse(JSON.parse(String(request.body)));
      if (!edit.success) return refuse("INVALID_INPUT");
      if (edit.data.username === "grep") return refuse("USERNAME_TAKEN");
      Object.assign(me, edit.data);
      write(me);
    }
    if (request.method === "DELETE") sessionStorage.clear();
    return Response.json(me.role === "admin" ? { ...me, reportsWaiting: waitingReports() } : me);
  }
  if (path === "/api/auth/sign-out") return Response.json({});

  if (/^\/api\/(discussions|replies|reports|moderation)/.test(path)) return answerCommunity(path, request, me);

  const [, id, action = ""] = /^\/api\/cases\/(\d{2})\/(.+)$/.exec(path) ?? [];
  const item = cases.find((one) => one.id === id && one.published);
  if (!id || !item?.debrief) return refuse("NOT_FOUND");
  const debrief = readDebrief(item.debrief);
  const now = new Date().toISOString();
  let mine = me.progress.find((p) => p.caseId === id);

  if (action === "session") {
    if (!mine) {
      mine = { caseId: id, status: "in_progress", hintsOpened: 0, sessionCode: "AB12CD34", startedAt: now, finishedAt: null, lesson: null };
      me.progress.push(mine);
      write(me);
    }
    return Response.json({ caseId: id, sessionCode: mine.sessionCode, download: `/app/downloads/${id}-${item.slug}.zip` });
  }
  if (!mine) return refuse("NOT_FOUND");
  if (action.startsWith("hints/")) {
    mine.hintsOpened = Math.max(mine.hintsOpened, Number(action.slice(6)));
    write(me);
    return Response.json({});
  }
  if (action === "debrief") return mine.status === "in_progress" ? refuse("CASE_LOCKED") : Response.json(debrief);
  if (action === "give-up") {
    if (mine.status === "in_progress") Object.assign(mine, { status: "gave_up", finishedAt: now, lesson: debrief.lesson });
    write(me);
    return Response.json({ status: mine.status });
  }
  if (action === "submit") {
    if (wrong >= 10) return refuse("TOO_MANY_ATTEMPTS");
    const { code } = JSON.parse(String(request.body)) as { code: string };
    if (code !== (await completionCode(mine.sessionCode, id, item.salt))) {
      wrong += 1;
      return refuse("CODE_MISMATCH");
    }
    Object.assign(mine, { status: "solved", finishedAt: now, lesson: debrief.lesson });
    const solves = me.progress.filter((p) => p.status === "solved").map((p) => ({ caseId: p.caseId, hintsOpened: p.hintsOpened, gaveUp: false }));
    const newBadges = earnedBadges(solves).filter((badge) => !me.badges.some((b) => b.id === badge));
    me.badges.push(...newBadges.map((badge) => ({ id: badge, earnedAt: now })));
    write(me);
    return Response.json({ status: "solved", solvedCount: solves.length, newBadges });
  }
  return refuse("NOT_FOUND");
}

/** The right code, for the note at the bottom of the case page. */
export async function answerCode(id: string) {
  const item = cases.find((one) => one.id === id)!;
  const mine = read().progress.find((p) => p.caseId === id);
  return completionCode(mine?.sessionCode ?? "AB12CD34", id, item.salt);
}
