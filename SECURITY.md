# Security

<img align="right" src=".github/readme/cron.svg" width="260" alt="Cron, the crow who keeps an eye on things">

## Reporting a problem

Please don't open a public issue. On GitHub, open the **Security** tab of this repo and choose **Report a vulnerability**. Only the maintainer can see it.

Tell us what you found, how to reproduce it, and what someone could do with it. Please don't include other people's data.

This is a one-person project, so replies can take a few days.

## What counts

- The website, the API and sign-in
- The scripts you run on your laptop: `yard`, and any `check.sh` or `prepare.sh`
- Anything that makes a practice shop reachable from outside your laptop
- Anything that lets a case touch files or containers that aren't its own

## What doesn't

The shops are broken on purpose, and some of them have a security mistake in them because that's the lesson. Finding one of those means you're doing it right.

The passwords and keys in `cases/` are made up. They don't open anything, so they're not a leak.

If something in a case puts the laptop running it at risk, that does count. Please report it.

## Which version

Only the newest version of `main` gets fixes. If you downloaded a case a while ago, download it again before you report something.
