import { me } from "contract";
import { expect, test } from "vitest";
import { account, session, user } from "../src/db/schema";
import { cleanUp } from "../src/services/cleanup";
import { ask, db, env, errorOf, logs, signIn, signInAdmin, visitGitHub } from "./yard";

test("signing in makes an account and keeps no key to GitHub", async () => {
  const { url, back } = await visitGitHub({ id: 42, login: "Rani-P", name: "Rani Putri", email: "rani@example.com" });
  expect(url.origin + url.pathname).toBe("https://github.com/login/oauth/authorize");
  expect(url.searchParams.get("scope")!.split(" ").sort()).toEqual(["read:user", "user:email"]);
  // Otherwise GitHub quietly signs you back in with the account you just left.
  expect(url.searchParams.get("prompt")).toBe("select_account");
  expect(url.searchParams.get("redirect_uri")).toBe("http://localhost:8787/api/auth/callback/github");
  expect(back.status).toBe(302);
  expect(back.headers.get("location")).toBe("/app");
  const cookie = back.headers.getSetCookie().find((c) => c.startsWith("better-auth.session_token="))!;
  expect(cookie).toMatch(/HttpOnly/);
  expect(cookie).toMatch(/SameSite=Lax/);
  expect(cookie).toMatch(/Max-Age=604800/);

  expect(await db.select().from(user)).toMatchObject([{ name: "Rani Putri", username: "rani-p", email: "rani@example.com" }]);
  expect(await db.select().from(account)).toMatchObject([{ accountId: "42", accessToken: null, refreshToken: null, idToken: null }]);
  expect(logs.join()).toContain("signed-in");
  expect(logs.join()).not.toMatch(/rani|gho_/i);
});

test("the second time, it's the same account, and it keeps the name you chose", async () => {
  const rani = await signIn("rani", { id: 42 });
  await rani("/api/me", { method: "PATCH", body: { displayName: "Ran", username: "ran-fixes", bio: null } });
  const again = await signIn("rani-renamed", { id: 42, name: "Someone Else" });
  expect(me.parse(await (await again("/api/me")).json())).toMatchObject({ displayName: "Ran", username: "ran-fixes" });
  expect(await db.$count(user)).toBe(1);
});

test("a username that's taken or odd still ends up as one that fits", async () => {
  await signIn("rani");
  await signIn("RANI", { email: "other@example.com" });
  await signIn("x");
  await signIn("admin");
  const names = (await db.select().from(user)).map((one) => one.username);
  expect(names[1]).toMatch(/^rani-\d+$/);
  expect(names[2]).toBe("user-x");
  expect(names[3]).toMatch(/^admin-\d+$/);
});

test("a login that didn't start here, or was cancelled, gets nowhere", async () => {
  const forged = await visitGitHub({ id: 42, login: "rani" }, (query) => (query.set("state", "made-up"), query));
  const cancelled = await visitGitHub({ id: 42, login: "rani" }, (query) => (query.delete("code"), query.set("error", "access_denied"), query));
  for (const { back } of [forged, cancelled]) {
    expect(back.headers.get("location")).toMatch(/\/sign-in\/cancelled\?/);
    expect(back.headers.getSetCookie().join()).not.toMatch(/session_token=[^;]/);
  }
  expect(await db.$count(user)).toBe(0);
  expect(logs.join()).toContain("sign-in-failed");
});

test("signing out ends the session on the server too", async () => {
  const rani = await signIn("rani");
  expect((await rani("/api/me")).status).toBe(200);
  expect((await rani("/api/auth/sign-out", { method: "POST" })).status).toBe(200);
  expect(await db.$count(session)).toBe(0);
  expect(await errorOf(rani("/api/me"))).toBe("SIGN_IN_REQUIRED");
});

test("an old or forged session doesn't work, and old ones get cleaned up", async () => {
  const rani = await signIn("rani");
  expect(await errorOf(ask("/api/me", { cookie: rani.cookie.replace(/=.{10}/, "=aaaaaaaaaa") }))).toBe("SIGN_IN_REQUIRED");
  await db.update(session).set({ expiresAt: new Date(Date.now() - 1000) });
  expect(await errorOf(rani("/api/me"))).toBe("SIGN_IN_REQUIRED");
  await signIn("dimas");
  await db.update(session).set({ expiresAt: new Date(Date.now() - 1000) });
  await signIn("tom");
  await cleanUp(db);
  expect(await db.$count(session)).toBe(1);
});

test("the parts of Better Auth we don't use can't be reached", async () => {
  const rani = await signIn("rani");
  for (const path of ["update-user", "delete-user", "sign-up/email", "sign-in/email", "link-social", "unlink-account"]) {
    expect(await errorOf(rani(`/api/auth/${path}`, { method: "POST" })), path).toBe("NOT_FOUND");
  }
  for (const path of ["list-sessions", "list-accounts", "get-session", "get-access-token"]) expect(await errorOf(rani(`/api/auth/${path}`)), path).toBe("NOT_FOUND");
});

test("signing in too often is stopped", async () => {
  const never = { limit: async () => ({ success: false }) };
  const reply = await ask("/api/auth/sign-in/social", { method: "POST", env: { LOGIN_LIMIT: never } });
  expect(reply.status).toBe(429);
  expect(await errorOf(reply)).toBe("TOO_MANY_REQUESTS");
});

test("only the listed GitHub IDs are admins, whatever anyone calls themselves", async () => {
  const boss = await signInAdmin();
  const copycat = await signIn("boss", { id: 10000, name: "boss", email: "copy@example.com" });
  expect(me.parse(await (await boss("/api/me")).json()).role).toBe("admin");
  expect(me.parse(await (await copycat("/api/me")).json()).role).toBe("member");
  expect(me.parse(await (await boss("/api/me", { env: { ADMIN_GITHUB_IDS: "" } })).json()).role).toBe("member");
  expect(env.ADMIN_GITHUB_IDS).toContain("1000");
});
