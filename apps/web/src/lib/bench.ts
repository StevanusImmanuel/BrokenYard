// Decides what the dashboard shows. No page in here, so it can be tested on its own.
import type { CaseFile, Me, Pass, Progress } from "contract";
import { withoutPeeking } from "contract/badges";

export type BenchCase = Pick<CaseFile, "id" | "slug" | "title" | "level" | "topics" | "hints" | "published"> & { story: string };

export type Standing = "soon" | "new" | "in_progress" | "solved" | "gave_up";

export function standing(item: BenchCase, progress: Progress[]): Standing {
  return progress.find((p) => p.caseId === item.id)?.status ?? (item.published ? "new" : "soon");
}

export type Mood = "first" | "going" | "next" | "done";

/** The case to put on the bench when you arrive, and what to say about it. */
export function whatsOnTheBench(cases: BenchCase[], progress: Progress[]): { mood: Mood; item: BenchCase | undefined } {
  const find = (id: string | undefined) => cases.find((one) => one.id === id && one.published);
  const newest = (list: Progress[], when: (p: Progress) => string) => list.toSorted((a, b) => when(b).localeCompare(when(a)));

  const going = find(newest(progress.filter((p) => p.status === "in_progress"), (p) => p.startedAt)[0]?.caseId);
  if (going) return { mood: "going", item: going };
  const fresh = cases.find((one) => standing(one, progress) === "new");
  if (fresh) return { mood: progress.length ? "next" : "first", item: fresh };
  return { mood: "done", item: find(newest(progress, (p) => p.finishedAt ?? p.startedAt)[0]?.caseId) };
}

export interface LogLine {
  at: string;
  what: "started" | "solved" | "gave_up" | "earned";
  /** A case number, or a badge ID for "earned". */
  id: string;
}

/** Everything that happened, newest first. */
export function yardLog({ progress, badges }: Pick<Me, "progress" | "badges">): LogLine[] {
  const lines: LogLine[] = progress.flatMap((p) => [
    { at: p.startedAt, what: "started" as const, id: p.caseId },
    ...(p.finishedAt && p.status !== "in_progress" ? [{ at: p.finishedAt, what: p.status, id: p.caseId }] : []),
  ]);
  for (const badge of badges) lines.push({ at: badge.earnedAt, what: "earned", id: badge.id });
  // Things at the same moment keep their order: a badge comes after the fix that earned it.
  return lines
    .map((line, i) => ({ line, i }))
    .sort((a, b) => b.line.at.localeCompare(a.line.at) || b.i - a.i)
    .map(({ line }) => line);
}

/** How far along you are with each badge on the wall. */
export function towardsBadges({ progress, bestAnswers }: Pick<Me, "progress" | "bestAnswers">) {
  const solved = progress.filter((p) => p.status === "solved");
  return {
    "first-bolt": [Math.min(solved.length, 1), 1],
    "hands-dirty": [Math.min(solved.length, 5), 5],
    "basics-done": [solved.filter((p) => p.caseId <= "07").length, 7],
    "no-peeking": [Math.min(solved.filter(withoutPeeking).length, 5), 5],
    "good-neighbor": [Math.min(bestAnswers, 3), 3],
    "halfway-there": [Math.min(solved.length, 10), 10],
    "past-the-middle": [solved.filter((p) => p.caseId >= "08" && p.caseId <= "15").length, 8],
    "night-shift": [solved.filter((p) => p.caseId >= "16").length, 5],
    "workshop-chief": [Math.min(solved.length, 20), 20],
  } as const;
}

/** Midnight to 5 is late, not morning. */
export function partOfDay(hour: number) {
  if (hour < 5) return "late";
  if (hour < 12) return "morning";
  return hour < 18 ? "afternoon" : "evening";
}

export function sky(hour: number) {
  if (hour < 5 || hour >= 19) return "night";
  return hour >= 17 || hour < 7 ? "dusk" : "day";
}

/** "today", "yesterday", "3 days ago", counted in calendar days. */
export function daysAgo(then: Date, now: Date) {
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.min(0, Math.round((midnight(then) - midnight(now)) / 86_400_000));
  return new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(days, "day");
}

export const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (whole, key: string) => String(values[key] ?? whole));

export function initials(name: string) {
  const words = name.trim().split(/\s+/);
  return [words[0], words.length > 1 ? words.at(-1) : ""].map((w) => [...(w ?? "")][0] ?? "").join("").toUpperCase();
}

/** "5 minutes ago", "3 hours ago", then calendar days. */
export function timeAgo(then: Date, now: Date) {
  const minutes = Math.round((then.getTime() - now.getTime()) / 60_000);
  const format = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (minutes > -1) return "just now";
  if (minutes > -60) return format.format(minutes, "minute");
  if (minutes > -60 * 12) return format.format(Math.round(minutes / 60), "hour");
  return daysAgo(then, now);
}

/** What a clock shows: "0:07", "12:34", "1:05:09". */
export function clockFace(ms: number) {
  const seconds = Math.floor(ms / 1000);
  const two = (n: number) => String(n).padStart(2, "0");
  const [h, m, s] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

/** How you'd say it: "45 sec", "12 min 34 sec", "3 hr 5 min". */
export function duration(ms: number) {
  const seconds = Math.floor(ms / 1000);
  const parts = [[Math.floor(seconds / 3600), "hr"], [Math.floor(seconds / 60) % 60, "min"], [seconds % 60, "sec"]] as const;
  const from = Math.max(0, parts.findIndex(([n]) => n > 0));
  const shown = parts.slice(seconds ? from : 2, seconds ? from + 2 : 3).filter(([n], i) => n > 0 || i === 0);
  return shown.map(([n, unit]) => `${n} ${unit}`).join(" ");
}

/** Your own pass, the way everyone else gets to see it. */
export const passOf = (me: Me): Pass => ({
  username: me.username,
  displayName: me.displayName,
  bio: me.bio,
  photo: me.photo,
  joinedAt: me.joinedAt,
  isAdmin: me.role === "admin",
  solved: me.progress.filter((one) => one.status === "solved").length,
  bestAnswers: me.bestAnswers,
  badges: me.badges,
});
