// Made-up accounts for looking at signed-in pages before the API exists. Only the dev server serves them.
import type { Me } from "contract";

const member = { bio: null, photo: null, joinedAt: "2026-12-31T09:00:00.000Z", role: "member" as const, reportsWaiting: 0, bestAnswers: 0 };
const rani = { ...member, username: "ranip", displayName: "Rani Putri" };
const yesterday = new Date(Date.now() - 86_400_000).toISOString();
const today = new Date(Date.now() - 1_800_000).toISOString();
const shop = { caseId: "01", sessionCode: "AB12CD34", startedAt: yesterday, clock: { ms: 0, isRunning: false }, bestMs: null, isAgain: false, gaveUp: false, hintsThisTime: 1 };
const lesson = "Inside a container, localhost means that container.";

export const samples: Record<string, Me> = {
  admin: { ...member, username: "stevanus", displayName: "Stevanus Immanuel", role: "admin", reportsWaiting: 2, progress: [], badges: [] },
  first: { ...rani, progress: [], badges: [] },
  going: { ...rani, progress: [{ ...shop, status: "in_progress", clock: { ms: 754_000, isRunning: true }, hintsOpened: 1, finishedAt: null, lesson: null }], badges: [] },
  done: {
    ...rani,
    progress: [{ ...shop, status: "solved", clock: { ms: 1_394_000, isRunning: false }, bestMs: 1_394_000, hintsOpened: 1, finishedAt: today, lesson }],
    badges: [{ id: "first-bolt", earnedAt: today }],
  },
};
