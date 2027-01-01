import { parse } from "yaml";
import { z } from "zod";

const line = z.string().min(1);

/** cases/<case>/content/<language>/guide.yaml */
export const guide = z.strictObject({
  /** What the drawing on the case page plays. */
  scene: z.enum(["visit", "redeploy", "proxy", "door", "ports", "note", "rebuild", "warmup", "cover", "photos", "opener", "packing", "report", "fence", "checkup", "scanner", "closing", "lock", "rollback", "night"]).default("visit"),
  open: z.strictObject({ title: line, before: line, after: line }),
  where: line,
  visit: z.strictObject({ broken: line, fixed: line }),
  parts: z.array(z.strictObject({ kind: z.enum(["browser", "nginx", "shop", "database", "laptop", "admin", "folder", "image", "scanner"]), name: line, detail: line })).min(2),
  checks: z.array(line).min(1),
  tools: z.array(z.tuple([line, line])).min(1),
  words: z.array(z.tuple([line, line])).min(1),
});
export type Guide = z.infer<typeof guide>;

export interface Debrief {
  lesson: string;
  what: string;
  /** Lines of a diff, each starting with "+", "-" or a space. */
  diff: string[];
  next: string;
}

/** hints.md is a numbered list, one line per hint. */
export const readHints = (text: string) => [...text.matchAll(/^\d+\. (.+)$/gm)].map(([, hint]) => hint ?? "");

export function readDebrief(text: string): Debrief {
  const [, top, body] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text.replaceAll("\r\n", "\n")) ?? [];
  const lesson = top ? (parse(top) as { lesson?: string }).lesson : undefined;
  const part = (heading: string) => new RegExp(`^## ${heading}\\n+([\\s\\S]*?)(?=\\n## |$(?![\\s\\S]))`, "m").exec(body ?? "")?.[1]?.trim();
  const what = part("What happened");
  const next = part("Next time");
  if (!lesson || !what || !next) throw new Error('debrief.md needs a lesson, "What happened" and "Next time"');
  const [, diff] = /```diff\n([\s\S]*?)\n```/.exec(what) ?? [];
  return { lesson, what: what.replace(/```diff[\s\S]*?```/, "").trim(), diff: diff?.split("\n") ?? [], next };
}
