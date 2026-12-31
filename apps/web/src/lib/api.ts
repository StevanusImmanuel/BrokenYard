import type { Me } from "contract";
import { links } from "./links";

const GIVE_UP_MS = 10_000;

/** Your account and progress. Without a session, this leaves for the sign-in page and never answers. */
export async function getMe(): Promise<Me> {
  const sample = import.meta.env.DEV && new URLSearchParams(location.search).get("sample");
  const reply = await fetch(sample ? `/api/samples/${sample}` : "/api/me", {
    cache: "no-store",
    signal: AbortSignal.timeout(GIVE_UP_MS),
  });
  if (reply.status === 401) {
    location.replace(links.signInEnded);
    return new Promise(() => {});
  }
  if (!reply.ok) throw new Error(`/api/me answered ${reply.status}`);
  return (await reply.json()) as Me;
}

export async function signOut() {
  const reply = await fetch("/api/auth/sign-out", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
    signal: AbortSignal.timeout(GIVE_UP_MS),
  });
  if (!reply.ok) throw new Error(`Signing out answered ${reply.status}`);
}
