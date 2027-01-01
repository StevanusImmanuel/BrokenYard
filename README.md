# BrokenYard

Fix broken servers before it's your job to.

BrokenYard gives you small systems that are already broken. Run one on your laptop with Docker, find out why, and fix it.

**It's still being built.** Everything works on a laptop, with fifteen cases to solve, but it isn't online yet.

## How it'll work

1. Sign in with GitHub and pick a case.
2. Download it and start it on your own laptop.
3. Look around, find the fault, and fix it.
4. Run the check. If your fix holds, it gives you a code.
5. Paste the code on the website and read what was going on.

## Working on the code

You'll need Git and Node.js 24, plus pnpm. The exact pnpm version is in `package.json`.

```sh
pnpm install
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Each command runs the script with the same name in every package that has one.

To see the website while you work on it:

```sh
pnpm --filter web dev
```

Its browser tests need Chromium once: `pnpm --filter web exec playwright install chromium`. Then run `pnpm --filter web test:e2e`.

That one makes up its own data, so you can look at every page without an account.

To run the website, the API and a local database together:

1. Create a [GitHub OAuth App](https://github.com/settings/developers) with `http://localhost:8787/api/auth/callback/github` as its callback.
2. Copy `.env.example` to `apps/api/.dev.vars` and fill it in.
3. Run `pnpm --filter api dev` and open `http://localhost:8787`.

To test the cases themselves, with Docker running and port 8080 free: `pnpm --filter tools test:cases`. That one needs macOS, Linux or WSL.

After changing `apps/api/src/db/schema.ts`, run `pnpm --filter api db:generate` and commit the migration it writes.

| Folder | What's in it |
|---|---|
| `apps/` | The website and the API |
| `packages/` | Code they share |
| `cases/` | The broken systems, with their stories, hints and checks |
| `tools/` | The `yard` script, and what packs and tests the cases |

Want to help? Start with [CONTRIBUTING.md](CONTRIBUTING.md). Found a security problem? Read [SECURITY.md](SECURITY.md) first, and please don't open a public issue.

## License

The code is under [AGPL-3.0](LICENSE). The writing in `cases/*/content` is under [CC BY 4.0](LICENSE-CONTENT).
