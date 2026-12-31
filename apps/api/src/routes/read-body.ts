import type { Context } from "hono";
import type { z } from "zod";
import { Refusal } from "../errors";

/** The body, if it's exactly what the contract asks for. */
export async function readBody<T>(c: Context, schema: z.ZodType<T>): Promise<T> {
  const result = schema.safeParse(await c.req.json().catch(() => undefined));
  if (!result.success) throw new Refusal("INVALID_INPUT");
  return result.data;
}
