# Helping out in the yard

<img align="right" src=".github/readme/grep.svg" width="260" alt="Grep, the yard dog">

Thanks for wanting to help. You don't have to write code for it: telling us that a case is confusing, or that a hint gives away too much, helps just as much.

For anything bigger than a small fix, open an issue before you start. It saves us both time.

## Setting up

You'll need Git, Node.js 24 and pnpm. The exact pnpm version is in `package.json`. For the cases you'll need Docker too.

```sh
pnpm install
```

### Only the website

```sh
pnpm --filter web dev
```

It makes up its own data, so you can look at every page without an account. Put one of these behind an address to start from somewhere else:

| Ending | You are |
|---|---|
| `?sample=first` | Someone who just signed in |
| `?sample=going` | Halfway through case 01 |
| `?sample=done` | Done with case 01 |
| `?sample=admin` | Looking after the community |

### The website, the API and a database

1. Create a [GitHub OAuth App](https://github.com/settings/developers) with `http://localhost:8787/api/auth/callback/github` as its callback.
2. Copy `.env.example` to `apps/api/.dev.vars` and fill it in.
3. Run `pnpm --filter api dev` and open `http://localhost:8787`.

After changing `apps/api/src/db/schema.ts`, run `pnpm --filter api db:generate` and commit the migration it writes.

### The real site

Only the maintainer can do this. `pnpm --filter api release` builds the website, brings the database up to date and puts everything live on Cloudflare. `apps/front` is what people reach at https://brokenyard.pages.dev. It hands out the public pages and passes the rest on to the Worker in `apps/api`. The settings are under `live` in `apps/api/wrangler.jsonc`. The secrets are only at Cloudflare, and `wrangler secret put <name> --env live` changes one.

## Making a change

1. Fork the repo and create a branch.
2. Make one change per pull request.
3. Run these before you open it:

   ```sh
   pnpm lint
   pnpm typecheck
   pnpm test
   pnpm build
   ```

4. Say what changed and how you checked it.

Changed something on the website? Run its browser tests as well. They need Chromium once:

```sh
pnpm --filter web exec playwright install chromium
pnpm --filter web test:e2e
```

Every change goes through a pull request, and the checks have to pass before it's merged.

## Working on a case

Every case is a folder in `cases/`. They all use the same shop, from `cases/_shared`, and each one breaks it in its own way.

| In the folder | What it's for |
|---|---|
| `case.yaml` | Its number, title, level and topic |
| `broken/` | The files that make it broken. They go over the ones in `_shared`. |
| `check.sh` | What has to work before it counts as fixed |
| `prepare.sh` | Makes what can't be downloaded, like a database with old orders. Most cases don't have one. |
| `solutions/` | Fixes that have to pass |
| `shortcuts/` | Things people try that shouldn't pass |
| `content/en/` | The story, the hints, the explanation, and the text on the case page |

A good case is something that really happens, has one clear lesson, and leaves a clue for anyone who looks. The check tests what the shop does and not what's in the files, so a fix you didn't think of passes too. And please add at least one shortcut: that's how we know the check can't be fooled.

To test them, with Docker running and port 8080 free:

```sh
pnpm --filter tools test:cases
```

It plays all the cases from start to finish, and that takes more than half an hour. To try one, add its number: `pnpm --filter tools test:cases -t "case 03"`. You'll need macOS, Linux or WSL for this.

Scripts that people run have to work in Bash 3.2, because that's what macOS comes with, and in Git Bash on Windows.

## Things to watch for

- **No secrets.** The repo is public, and so is its history. Real values go in `.dev.vars`, which Git ignores.
- **Obviously fake passwords.** The shops need passwords too. Make them look fake.
- **Only local ports.** Everything a case opens listens on `127.0.0.1`. A test checks that.
- **Scripts get read line by line.** People run them on their own laptops, so changes to `tools/`, `.github/` and any `check.sh` or `prepare.sh` take longer to review.
- **Clean addresses.** Every page and part has a plain path, like `/about`. Nothing puts a `#` in the address.
- **Plain English.** Write the way you'd explain it to a teammate.

## License

Code you contribute is under [AGPL-3.0](LICENSE). Writing in `cases/*/content` is under [CC BY 4.0](LICENSE-CONTENT).
