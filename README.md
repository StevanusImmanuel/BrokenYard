# BrokenYard

Fix broken servers before it's your job to.

BrokenYard gives you small systems that are already broken. Run one on your laptop with Docker, find out why, and fix it.

**It's still being built.** The front page is built, but you can't sign in or open a case yet.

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

| Folder | What's in it |
|---|---|
| `apps/` | The website and the API |
| `packages/` | Code they share |

Want to help? Start with [CONTRIBUTING.md](CONTRIBUTING.md). Found a security problem? Read [SECURITY.md](SECURITY.md) first, and please don't open a public issue.

## License

The code is under [AGPL-3.0](LICENSE). The writing in `cases/*/content` is under [CC BY 4.0](LICENSE-CONTENT).
