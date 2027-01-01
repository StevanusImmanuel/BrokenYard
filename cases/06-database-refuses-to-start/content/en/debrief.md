---
lesson: When Compose can't find a setting, it carries on with an empty one.
---

## What happened

`.env` had `DB_PASS`, but `docker-compose.yml` asks for `DB_PASSWORD`. Compose found nothing with that name, warned about it, and passed on an empty password. PostgreSQL won't set itself up without one, so it quit.

```diff
 # .env
-DB_PASS=not-a-real-password
+DB_PASSWORD=not-a-real-password
```

## Next time

Keep a `.env.example` with every name in it and no real values, so nobody has to go by notes. And if you write `${DB_PASSWORD:?set this in .env}`, Compose stops with that message when the value is missing.
