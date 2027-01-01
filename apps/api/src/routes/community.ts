import { editBody, newQuestion, newReply, newReport } from "contract";
import { Hono } from "hono";
import { z } from "zod";
import type { App } from "../env";
import { Refusal } from "../errors";
import { log } from "../log";
import { adminsOf, requireUser } from "../middleware/user";
import { giveBadges } from "../services/account";
import { acceptReply, addReply, askQuestion, deletePost, editPost, listQuestions, readQuestion, reportPost, type PostType } from "../services/community";
import { readBody } from "./read-body";

const filter = z.object({
  case: z.string().regex(/^\d{2}$/).optional(),
  q: z.string().trim().max(100).optional(),
  waiting: z.literal("1").optional(),
  cursor: z.string().max(60).optional(),
});
const accepted = z.strictObject({ replyId: z.string().max(40).nullable() });

/** Changing your own, and deleting it, works the same for questions and replies. */
const own = (type: PostType) =>
  new Hono<App>()
    .use(requireUser)
    .patch("/:id", async (c) => {
      await editPost(c.get("db"), c.get("user"), type, c.req.param("id"), (await readBody(c, editBody)).body);
      return c.json({});
    })
    .delete("/:id", async (c) => {
      const targetId = c.req.param("id");
      if (await deletePost(c.get("db"), c.get("user"), type, targetId)) log("moderated", { requestId: c.get("requestId"), by: c.get("user").id, targetType: type, targetId, decision: "delete" });
      return c.json({});
    });

export const discussions = own("discussion")
  .get("/", async (c) => {
    const query = filter.safeParse(c.req.query());
    if (!query.success) throw new Refusal("INVALID_INPUT");
    const { case: caseId, q: words, waiting, cursor } = query.data;
    return c.json(await listQuestions(c.get("db"), c.get("user"), adminsOf(c.env), { caseId, words, waiting: waiting === "1", cursor }));
  })
  .get("/:id", async (c) => c.json(await readQuestion(c.get("db"), c.get("user"), adminsOf(c.env), c.req.param("id"))))
  .post("/", async (c) => c.json(await askQuestion(c.get("db"), c.get("user"), await readBody(c, newQuestion))))
  .post("/:id/replies", async (c) => c.json(await addReply(c.get("db"), c.get("user"), c.req.param("id"), await readBody(c, newReply))))
  .put("/:id/accepted", async (c) => {
    const helper = await acceptReply(c.get("db"), c.get("user"), c.req.param("id"), (await readBody(c, accepted)).replyId);
    if (helper) await giveBadges(c.get("db"), helper);
    return c.json({});
  });

export const replies = own("reply");

export const reports = new Hono<App>().use(requireUser).post("/", async (c) => {
  await reportPost(c.get("db"), c.get("user"), await readBody(c, newReport));
  return c.json({});
});
