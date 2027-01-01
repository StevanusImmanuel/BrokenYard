import { tidyLine } from "contract";
import { betterAuth } from "better-auth/minimal";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { connect } from "./db";
import * as schema from "./db/schema";
import type { Bindings } from "./env";
import { log } from "./log";
import { freeUsername } from "./services/username";

const DAY = 60 * 60 * 24;

function create(env: Bindings) {
  const db = connect(env.DB);
  return betterAuth({
    baseURL: env.APP_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, { provider: "sqlite", schema }),
    socialProviders: {
      github: {
        clientId: env.GITHUB_CLIENT_ID,
        clientSecret: env.GITHUB_CLIENT_SECRET,
        // GitHub stays signed in when you sign out here. This lets people pick which account to come back with.
        prompt: "select_account",
        // Asks for read:user and user:email, and nothing else.
        mapProfileToUser: (profile) => ({ name: [...(tidyLine(profile.name ?? "") || profile.login)].slice(0, 50).join("").trim(), username: profile.login }),
      },
    },
    // Comes from mapProfileToUser. Changing it goes through our own PATCH /api/me, because auth routes that could are closed.
    user: { additionalFields: { username: { type: "string", required: true } } },
    session: { expiresIn: 7 * DAY, updateAge: DAY },
    account: { updateAccountOnSignIn: false },
    onAPIError: { errorURL: `${env.APP_URL}/sign-in/cancelled` },
    advanced: { ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] } },
    // Our own limits run first, and don't use up database writes.
    rateLimit: { enabled: false },
    telemetry: { enabled: false },
    databaseHooks: {
      user: { create: { before: async (user) => ({ data: { ...user, username: await freeUsername(db, String(user.username)) } }) } },
      // We only need to know who they are. The key to their GitHub account is thrown away.
      account: { create: { before: async (account) => ({ data: { ...account, accessToken: null, refreshToken: null, idToken: null } }) } },
      session: { create: { after: async ({ userId }) => log("signed-in", { userId }) } },
    },
  });
}

let cached: { env: Bindings; auth: ReturnType<typeof create> } | undefined;

/** Setting it up takes a while, so each Worker does it once. */
export function authFor(env: Bindings) {
  if (cached?.env !== env) cached = { env, auth: create(env) };
  return cached.auth;
}
