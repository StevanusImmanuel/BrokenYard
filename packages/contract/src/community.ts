import { z } from "zod";

const caseId = z.string().regex(/^\d{2}$/);
const id = z.string().min(1).max(40);
const when = z.iso.datetime();
const body = z.string().trim().min(1).max(5000);

/** Null once someone deletes their account. Their words stay, so the conversation still makes sense. */
const author = z.object({ username: z.string(), displayName: z.string(), isAdmin: z.boolean() }).nullable();

const question = z.object({
  id,
  caseId,
  title: z.string(),
  author,
  createdAt: when,
  replies: z.int().min(0),
  isAnswered: z.boolean(),
});
export type QuestionSummary = z.infer<typeof question>;

/** GET /api/discussions. `next` is null on the last page. */
export const questionPage = z.object({ questions: z.array(question), next: z.string().nullable() });
export type QuestionPage = z.infer<typeof questionPage>;

/** `isHidden`: an admin took it down. Only admins still get the body. For everyone else it's empty. */
const reply = z.object({ id, author, body: z.string(), isHidden: z.boolean(), hasSpoiler: z.boolean(), createdAt: when, editedAt: when.nullable(), isMine: z.boolean() });
export type Reply = z.infer<typeof reply>;

/** GET /api/discussions/:id. */
export const discussion = question
  .omit({ replies: true, isAnswered: true })
  .extend({ body: z.string(), isHidden: z.boolean(), hasSpoiler: z.boolean(), editedAt: when.nullable(), isMine: z.boolean(), acceptedReplyId: id.nullable(), replies: z.array(reply) });
export type Discussion = z.infer<typeof discussion>;

/** POST /api/discussions. */
export const newQuestion = z.strictObject({ caseId, title: z.string().trim().min(10).max(120), body, hasSpoiler: z.boolean() });
export type NewQuestion = z.infer<typeof newQuestion>;

/** POST /api/discussions/:id/replies. */
export const newReply = z.strictObject({ body, hasSpoiler: z.boolean() });
export type NewReply = z.infer<typeof newReply>;

/** PATCH /api/discussions/:id and /api/replies/:id. */
export const editBody = z.strictObject({ body });

export const reportReasons = ["secret", "spoiler", "rude", "spam"] as const;
export type ReportReason = (typeof reportReasons)[number];
/** POST /api/reports. */
export const newReport = z.strictObject({ targetType: z.enum(["discussion", "reply"]), targetId: id, reason: z.enum(reportReasons) });
export type NewReport = z.infer<typeof newReport>;

/** Everything reported about one post, together. Only admins can ask for these. */
const reportedPost = z.object({
  targetType: z.enum(["discussion", "reply"]),
  targetId: id,
  questionId: id,
  questionTitle: z.string(),
  author,
  isSuspended: z.boolean(),
  body: z.string(),
  isHidden: z.boolean(),
  createdAt: when,
  /** How many people gave each reason. */
  reasons: z.partialRecord(z.enum(reportReasons), z.int().min(1)),
  reportedAt: when,
  /** Null while it's waiting for someone to look. */
  decidedAt: when.nullable(),
});
export type ReportedPost = z.infer<typeof reportedPost>;

/** GET /api/moderation/reports?status=waiting|done. */
export const reportPage = z.object({ posts: z.array(reportedPost), next: z.string().nullable() });
export type ReportPage = z.infer<typeof reportPage>;

/** PATCH /api/moderation/posts. "reopen" undoes a decision. */
export const decision = z.strictObject({ targetType: z.enum(["discussion", "reply"]), targetId: id, decision: z.enum(["hide", "keep", "reopen"]) });
export type Decision = z.infer<typeof decision>;

/** GET /api/moderation/overview. */
export const overview = z.object({ waiting: z.int(), hidden: z.int(), suspended: z.int(), unanswered: z.int() });
export type Overview = z.infer<typeof overview>;

/** GET /api/moderation/users: the people who are suspended right now. */
export const suspendedPeople = z.object({ people: z.array(z.object({ username: z.string(), displayName: z.string(), since: when })) });
export type SuspendedPeople = z.infer<typeof suspendedPeople>;

/** PATCH /api/moderation/users/:username. */
export const userStatus = z.strictObject({ status: z.enum(["active", "suspended"]) });
