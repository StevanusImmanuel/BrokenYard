// The ZIP of every case you can open, made while the site is built.
import type { APIRoute } from "astro";
import { caseFiles, zip } from "tools/case-files";
import { cases } from "../../../lib/cases";

export const getStaticPaths = () => cases.filter((one) => one.published).map(({ id, slug }) => ({ params: { name: `${id}-${slug}` } }));

// Astro always runs from apps/web.
export const GET: APIRoute<never, { name: string }> = async ({ params }) => new Response(zip(await caseFiles("../..", params.name)), { headers: { "content-type": "application/zip" } });
