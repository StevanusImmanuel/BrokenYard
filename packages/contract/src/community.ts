import { z } from "zod";

const caseId = z.string().regex(/^\d{2}$/);
const id = z.string().min(1).max(40);
const when = z.iso.datetime();
const body = z.string().trim().min(1).max(5000);

/** Null once someone deletes their account. Their words stay, so the conversation still makes sense. */
const author = z.object({ username: z.string(), displayName: z.string() }).nullable();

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

const reply = z.object({ id, author, body: z.string(), hasSpoiler: z.boolean(), createdAt: when, editedAt: when.nullable(), isMine: z.boolean() });
export type Reply = z.infer<typeof reply>;

/** GET /api/discussions/:id. */
export const discussion = question
  .omit({ replies: true, isAnswered: true })
  .extend({ body: z.string(), hasSpoiler: z.boolean(), editedAt: when.nullable(), isMine: z.boolean(), acceptedReplyId: id.nullable(), replies: z.array(reply) });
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
/** POST /api/reports. */
export const newReport = z.strictObject({ targetType: z.enum(["discussion", "reply"]), targetId: id, reason: z.enum(reportReasons) });
export type NewReport = z.infer<typeof newReport>;
