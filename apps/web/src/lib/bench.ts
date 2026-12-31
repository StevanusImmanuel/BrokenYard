// Decides what the dashboard shows. No page in here, so it can be tested on its own.
import type { CaseFile, Me, Progress } from "contract";

export type BenchCase = Pick<CaseFile, "id" | "slug" | "title" | "topics" | "hints" | "published">;

export type Bench =
  | { state: "first" | "next"; item: BenchCase }
  | { state: "going"; item: BenchCase; progress: Progress }
  | { state: "done"; item: undefined };

export function whatsOnTheBench(cases: BenchCase[], progress: Me["progress"]): Bench {
  const open = cases.filter((one) => one.published);
  const going = progress
    .filter((p) => p.status === "in_progress")
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  for (const p of going) {
    const item = open.find((one) => one.id === p.caseId);
    if (item) return { state: "going", item, progress: p };
  }
  const item = open.find((one) => !progress.some((p) => p.caseId === one.id));
  if (!item) return { state: "done", item: undefined };
  return { state: progress.length ? "next" : "first", item };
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
