<h1 align="center"><img src=".github/readme/banner.svg" width="100%" alt="BrokenYard. Fix broken servers before it's your job to."></h1>

<p align="center">
  <a href="https://github.com/StevanusImmanuel/BrokenYard/actions/workflows/ci.yml"><img src="https://github.com/StevanusImmanuel/BrokenYard/actions/workflows/ci.yml/badge.svg?branch=main" alt="Status of the checks"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/code-AGPL--3.0-F0B92D?labelColor=1E2B2E" alt="Code: AGPL-3.0"></a>
  <a href="LICENSE-CONTENT"><img src="https://img.shields.io/badge/cases-CC_BY_4.0-7FB4DC?labelColor=1E2B2E" alt="Cases: CC BY 4.0"></a>
</p>

Most people fix their first broken server when it's a real one, with someone waiting. BrokenYard is a place to practice before that.

It gives you a small shop that's already broken. You run it on your own laptop with Docker, find out why, and fix it. There are **20 cases**, from a shop that can't find its database to a night where three things are wrong at once.

**Try it at [brokenyard.pages.dev](https://brokenyard.pages.dev).** It's free, and nothing you break in here matters.

<p align="center"><img src=".github/readme/dashboard.png" width="88%" alt="The dashboard: cases hang from a rail, and the next one lies on the workbench under a lamp"></p>

## The crew

<table>
<tr>
<td width="50%"><img src=".github/readme/grep.svg" width="100%" alt="Grep, a black and white dog with a power plug for a tail"></td>
<td width="50%"><img src=".github/readme/cron.svg" width="100%" alt="Cron, a black crow with a clock around his neck"></td>
</tr>
<tr>
<td valign="top"><b>Grep</b> lives in the yard. He's good at sniffing through logs, and he's happy every single time you fix something.</td>
<td valign="top"><b>Cron</b> doesn't live here. He just turns up at the same time every day, looks at what you're doing, and leaves.</td>
</tr>
</table>

## How it works

1. **Pick a case.** Each one starts with a message from the team, like "Restarting the shop takes forever".
2. **Run it on your laptop.** You download a small folder and start it with one command.
3. **Find it and fix it.** Use the same commands you'd use at work. Stuck? There are three hints, and they open one at a time.
4. **Run the check.** It tests what the shop does, so any fix that really works is fine.
5. **Paste your code.** You get an explanation of what went wrong, and sometimes a badge.

```text
$ ./yard check
✔ The shop stops in under 8 seconds
✔ It ends with exit code 0
✔ The last order gets saved

   __
 /|o \_____/
 \|_=_    |
    |_|--|_|

3 of 3 passing. Here's your code:

K17-4C7E-90AB
```

Every case also has a drawing that plays what goes wrong. In this one the bell rings for closing time, but the one at the door doesn't tell anyone.

<p align="center"><img src=".github/readme/case.png" width="88%" alt="A drawing of a browser, a shop with its lights off and a database. An order lies on the ground, and the doorman has a question mark above his head"></p>

## The cases

They get harder as you go, and each one builds on what you learned before.

### Beginner

One thing is broken, and the clue is close by.

<table>
<tr><th align="left">Case</th><th align="left">Topic</th></tr>
<tr><td width="560"><img src=".github/readme/cases/01.svg" width="72" align="center" alt=""> &nbsp;<b>01</b> &nbsp;The shop went down after an update</td><td width="200">Networking</td></tr>
<tr><td width="560"><img src=".github/readme/cases/02.svg" width="72" align="center" alt=""> &nbsp;<b>02</b> &nbsp;Every deploy wipes the data</td><td width="200">Volumes</td></tr>
<tr><td width="560"><img src=".github/readme/cases/03.svg" width="72" align="center" alt=""> &nbsp;<b>03</b> &nbsp;The site is up, but it says 502</td><td width="200">Reverse proxy</td></tr>
<tr><td width="560"><img src=".github/readme/cases/04.svg" width="72" align="center" alt=""> &nbsp;<b>04</b> &nbsp;The container runs, the browser disagrees</td><td width="200">Bind address</td></tr>
<tr><td width="560"><img src=".github/readme/cases/05.svg" width="72" align="center" alt=""> &nbsp;<b>05</b> &nbsp;Two services, one port</td><td width="200">Port mapping</td></tr>
<tr><td width="560"><img src=".github/readme/cases/06.svg" width="72" align="center" alt=""> &nbsp;<b>06</b> &nbsp;The database refuses to start</td><td width="200">Environment variables</td></tr>
<tr><td width="560"><img src=".github/readme/cases/07.svg" width="72" align="center" alt=""> &nbsp;<b>07</b> &nbsp;You fixed it, but the old version still shows</td><td width="200">Building images</td></tr>
</table>

### Intermediate

It works, until something else happens.

<table>
<tr><th align="left">Case</th><th align="left">Topic</th></tr>
<tr><td width="560"><img src=".github/readme/cases/08.svg" width="72" align="center" alt=""> &nbsp;<b>08</b> &nbsp;The shop gives up before the database is ready</td><td width="200">Startup order</td></tr>
<tr><td width="560"><img src=".github/readme/cases/09.svg" width="72" align="center" alt=""> &nbsp;<b>09</b> &nbsp;Installed modules go missing</td><td width="200">Bind mounts</td></tr>
<tr><td width="560"><img src=".github/readme/cases/10.svg" width="72" align="center" alt=""> &nbsp;<b>10</b> &nbsp;Product photos won't upload</td><td width="200">File permissions</td></tr>
<tr><td width="560"><img src=".github/readme/cases/11.svg" width="72" align="center" alt=""> &nbsp;<b>11</b> &nbsp;The script is there, but Docker can't find it</td><td width="200">Line endings</td></tr>
<tr><td width="560"><img src=".github/readme/cases/12.svg" width="72" align="center" alt=""> &nbsp;<b>12</b> &nbsp;The image that got too big</td><td width="200">Multi-stage builds</td></tr>
<tr><td width="560"><img src=".github/readme/cases/13.svg" width="72" align="center" alt=""> &nbsp;<b>13</b> &nbsp;The monthly report kills the shop</td><td width="200">Memory limits</td></tr>
<tr><td width="560"><img src=".github/readme/cases/14.svg" width="72" align="center" alt=""> &nbsp;<b>14</b> &nbsp;The shop and the database can't see each other</td><td width="200">Docker networks</td></tr>
<tr><td width="560"><img src=".github/readme/cases/15.svg" width="72" align="center" alt=""> &nbsp;<b>15</b> &nbsp;Healthy app, unhealthy container</td><td width="200">Health checks</td></tr>
</table>

### Advanced

The kind that wakes people up at night.

<table>
<tr><th align="left">Case</th><th align="left">Topic</th></tr>
<tr><td width="560"><img src=".github/readme/cases/16.svg" width="72" align="center" alt=""> &nbsp;<b>16</b> &nbsp;A secret key ended up in the image</td><td width="200">Image security</td></tr>
<tr><td width="560"><img src=".github/readme/cases/17.svg" width="72" align="center" alt=""> &nbsp;<b>17</b> &nbsp;Orders vanish on every restart</td><td width="200">Signals</td></tr>
<tr><td width="560"><img src=".github/readme/cases/18.svg" width="72" align="center" alt=""> &nbsp;<b>18</b> &nbsp;New password, locked out</td><td width="200">Credentials</td></tr>
<tr><td width="560"><img src=".github/readme/cases/19.svg" width="72" align="center" alt=""> &nbsp;<b>19</b> &nbsp;Bad release, roll it back</td><td width="200">Tags and rollbacks</td></tr>
<tr><td width="560"><img src=".github/readme/cases/20.svg" width="72" align="center" alt=""> &nbsp;<b>20</b> &nbsp;One long night</td><td width="200">Incident response</td></tr>
</table>

> [!WARNING]
> The answers are in this repo too, under `cases/`. Grep won't tell anyone if you look, but it's more fun if you don't.

## Try it today

The website isn't online yet. You can already play every case from a copy on your own laptop, with a pretend account.

You'll need [Docker](https://docs.docker.com/get-started/get-docker/), Git, [Node.js 24](https://nodejs.org) and [pnpm](https://pnpm.io/installation). On Windows, use Git Bash or WSL for the commands.

```sh
git clone https://github.com/StevanusImmanuel/BrokenYard.git
cd BrokenYard
pnpm install
pnpm --filter web dev
```

Then open <http://localhost:4321/app/cases?sample=first> and pick case 01. The page takes it from there. Your progress is gone when you close the tab, because that account isn't real.

## Is it safe to run?

Yes, and you don't have to take our word for it.

- The shops only listen on `127.0.0.1`, so nobody else on your network can get in.
- The scripts are plain Bash, so you can read them first. They never ask for `sudo`, and they don't send anything anywhere.
- They only touch Docker things that belong to the case. `./yard clean` removes them when you're done.
- Every password and key in a case is made up.

## Badges

There's no leaderboard. These are just for you.

<table align="center">
<tr><td align="center" width="200"><img src="apps/web/src/assets/badges/bolt.svg" width="84" alt=""><br><b>First Bolt</b><br>Solve your first case</td><td align="center" width="200"><img src="apps/web/src/assets/badges/glove.svg" width="84" alt=""><br><b>Hands Dirty</b><br>Solve 5 cases</td><td align="center" width="200"><img src="apps/web/src/assets/badges/toolbox.svg" width="84" alt=""><br><b>Basics Done</b><br>Finish cases 01 to 07</td></tr>
<tr><td align="center" width="200"><img src="apps/web/src/assets/badges/mask.svg" width="84" alt=""><br><b>No Peeking</b><br>Solve 5 without hints</td><td align="center" width="200"><img src="apps/web/src/assets/badges/mug.svg" width="84" alt=""><br><b>Good Neighbor</b><br>Get 3 of your answers picked as best</td><td align="center" width="200"><img src="apps/web/src/assets/badges/gauge.svg" width="84" alt=""><br><b>Halfway There</b><br>Solve 10 cases</td></tr>
<tr><td align="center" width="200"><img src="apps/web/src/assets/badges/tape.svg" width="84" alt=""><br><b>Past the Middle</b><br>Finish cases 08 to 15</td><td align="center" width="200"><img src="apps/web/src/assets/badges/lantern.svg" width="84" alt=""><br><b>Night Shift</b><br>Finish cases 16 to 20</td><td align="center" width="200"><img src="apps/web/src/assets/badges/hat.svg" width="84" alt=""><br><b>Workshop Chief</b><br>Solve all 20</td></tr>
</table>

## What's in the yard

| Folder | What's in it |
|---|---|
| `apps/web` | The website, made with Astro |
| `apps/api` | The API, made with Hono for Cloudflare Workers |
| `apps/front` | The way in on Cloudflare Pages |
| `packages/contract` | What those two agree on |
| `cases` | The broken shops, with their stories, hints and checks |
| `tools` | The `yard` script, and what packs and tests the cases |

Want to help, or add a case of your own? [CONTRIBUTING.md](CONTRIBUTING.md) tells you how to set everything up. Found a security problem? Read [SECURITY.md](SECURITY.md) first, and please don't open a public issue.

## License

The code is under [AGPL-3.0](LICENSE). The writing in `cases/*/content` is under [CC BY 4.0](LICENSE-CONTENT).

<p align="center"><img src=".github/readme/night.svg" width="100%" alt="Grep, asleep next to his kennel. Everything's quiet. Good night."></p>
