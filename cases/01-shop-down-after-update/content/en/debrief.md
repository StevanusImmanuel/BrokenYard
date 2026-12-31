---
lesson: Inside a container, localhost means that container.
---

## What happened

The shop was looking for the database at `localhost`, which points back to the shop's own container. Set `DB_HOST` to the database's service name and it connects.

## Next time

Run a quick smoke test in containers before you release. "Works on my laptop" only covers your laptop.
