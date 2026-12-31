// Made-up accounts for looking at signed-in pages before the API exists. Only the dev server serves them.
import type { Me } from "contract";

const rani = { username: "ranip", displayName: "Rani Putri" };
const yesterday = new Date(Date.now() - 86_400_000).toISOString();
const shop = { caseId: "01", sessionCode: "AB12CD34", startedAt: yesterday };
const lesson = "Inside a container, localhost means that container.";

export const samples: Record<string, Me> = {
  first: { ...rani, progress: [], badges: [] },
  going: { ...rani, progress: [{ ...shop, status: "in_progress", hintsOpened: 1, lesson: null }], badges: [] },
  done: {
    ...rani,
    progress: [{ ...shop, status: "solved", hintsOpened: 1, lesson }],
    badges: [{ id: "first-bolt", earnedAt: yesterday }],
  },
};
