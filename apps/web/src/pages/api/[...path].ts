// Stands in for the API while it's being written. The dev server answers here; a build leaves it out.
import type { APIRoute } from "astro";
import { samples } from "../../lib/samples";

export function getStaticPaths() {
  if (!import.meta.env.DEV) return [];
  const accounts = Object.entries(samples).map(([name, account]) => ({ params: { path: `samples/${name}` }, props: { account } }));
  return [...accounts, { params: { path: "me" }, props: { account: samples.going } }];
}

export const GET: APIRoute = ({ props }) => Response.json(props.account);
