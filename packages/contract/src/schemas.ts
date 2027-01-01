import { z } from "zod";
import { line, words } from "./tidy";
import { badgeIds } from "./badges";

const caseId = z.string().regex(/^\d{2}$/, 'Use two digits in quotes, like "01"');

/** What's in cases/<id>-<slug>/case.yaml. */
export const caseFile = z.strictObject({
  id: caseId,
  slug: z.string().regex(/^[a-z\d]+(-[a-z\d]+)*$/),
  title: z.string().min(1),
  level: z.enum(["beginner", "intermediate", "advanced"]),
  topics: z.array(z.string().min(1)).min(1),
  hints: z.int().min(1),
  salt: z.string().min(1),
  /** False while it's being built: people can see it's coming, but can't open it. */
  published: z.boolean(),
  /** True when something refuses to start, and that's the case. */
  startsBroken: z.boolean().default(false),
  /** Ports on the laptop that have to be free, next to 8080. */
  otherPorts: z.array(z.int()).default([]),
  /** Files that have to arrive with Windows line endings. They're kept with normal ones in here, so nothing can undo it. */
  windowsEndings: z.array(z.string()).default([]),
  /** True when you're on the server, where there are only images and no code. */
  withoutCode: z.boolean().default(false),
});
export type CaseFile = z.infer<typeof caseFile>;

/** Eight characters, without I, L, O and 0, which are easy to misread. */
export const sessionCode = z.string().regex(/^[A-HJKMNP-Z1-9]{8}$/);

/** How long someone has been working on a case. Only they can see it. */
export const clock = z.object({
  /** Up to the moment of this reply. */
  ms: z.int().min(0),
  isRunning: z.boolean(),
});
export type Clock = z.infer<typeof clock>;

/** What PUT /api/cases/:id/clock takes. It answers with the clock. */
export const clockEdit = z.strictObject({ isRunning: z.boolean() });

export const progress = z.object({
  caseId,
  status: z.enum(["in_progress", "solved", "gave_up"]),
  /** Before they first solved it. This is what counts for the No Peeking badge. */
  hintsOpened: z.int().min(0),
  /** They looked at the answer before they solved it. */
  gaveUp: z.boolean(),
  /** In the attempt they're on, or the last one they finished. */
  hintsThisTime: z.int().min(0),
  sessionCode,
  startedAt: z.iso.datetime(),
  /** When it was solved or given up. Null while it's in progress. */
  finishedAt: z.iso.datetime().nullable(),
  /** For the attempt they're on, or the last one. */
  clock,
  /** Their fastest fix. Null if the clock never ran. */
  bestMs: z.int().min(1).nullable(),
  /** They've solved it before and are doing it once more. It still counts as solved. */
  isAgain: z.boolean(),
  /** What the case teaches, in one line. Null until it's solved or given up, because it's the answer. */
  lesson: z.string().nullable(),
});
export type Progress = z.infer<typeof progress>;

const badges = z.array(z.object({ id: z.enum(badgeIds), earnedAt: z.iso.datetime() }));

/** What everyone who's signed in can see of someone. Never more than this. */
const shown = { username: z.string(), displayName: z.string(), bio: z.string().nullable(), /** Their picture at GitHub. */ photo: z.string().nullable(), joinedAt: z.iso.datetime() };

/** GET /api/people/:username: the yard pass of somebody in the community. */
export const pass = z.strictObject({ ...shown, isAdmin: z.boolean(), solved: z.int().min(0), /** Answers that someone picked as the one that worked. */ bestAnswers: z.int().min(0), badges });
export type Pass = z.infer<typeof pass>;

/** The answer to GET /api/me. */
export const me = z.object({
  ...shown,
  /** The API works this out from the GitHub ID on every request. It's never something a person can send. */
  role: z.enum(["member", "admin"]),
  /** Reported posts nobody has looked at yet. Always 0 for members. */
  reportsWaiting: z.int().min(0),
  /** How many of your answers someone picked as the one that worked. */
  bestAnswers: z.int().min(0),
  progress: z.array(progress),
  badges,
});
export type Me = z.infer<typeof me>;

/** What PATCH /api/me takes. */
export const profileEdit = z.strictObject({
  displayName: line(1, 50),
  username: z.string().regex(/^[a-z\d]+(-[a-z\d]+)*$/).min(3).max(30),
  bio: words(0, 160).nullable(),
});
export type ProfileEdit = z.infer<typeof profileEdit>;

/** The answer to POST /api/cases/:id/session. */
export const startReply = z.object({ caseId, sessionCode, download: z.string() });
export type StartReply = z.infer<typeof startReply>;

/** The answer to POST /api/cases/:id/submit when the code is right. */
export const submitReply = z.object({ status: z.literal("solved"), solvedCount: z.int().min(1), newBadges: z.array(z.enum(badgeIds)),
  /** How long this one took. Null if the clock never ran. */
  ms: z.int().min(1).nullable(),
  isBest: z.boolean(),
  hints: z.int().min(0),
});
export type SubmitReply = z.infer<typeof submitReply>;
