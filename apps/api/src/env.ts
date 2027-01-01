import type { Database } from "./db";

/** What wrangler.jsonc and .dev.vars put in the Worker. */
export interface Bindings {
  DB: D1Database;
  ASSETS: Fetcher;
  LOGIN_LIMIT: RateLimit;
  API_LIMIT: RateLimit;
  APP_URL: string;
  ADMIN_GITHUB_IDS: string;
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
  BETTER_AUTH_SECRET: string;
}

export interface User {
  id: string;
  username: string;
  displayName: string;
  bio: string | null;
  image: string | null;
  createdAt: Date;
  isAdmin: boolean;
}

export interface App {
  Bindings: Bindings;
  Variables: { requestId: string; db: Database; user: User };
}
