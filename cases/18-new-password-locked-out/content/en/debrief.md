---
lesson: POSTGRES_PASSWORD only counts the first time a database starts.
---

## What happened

PostgreSQL uses `POSTGRES_PASSWORD` once, when it makes its data. After that, the password is part of the data in the volume. So the shop came with the new one, and the database still had the old one. `ALTER USER` changes it where it's kept, and the orders don't even notice.

```diff
 $ docker compose exec db psql -U shop
+ALTER USER shop WITH PASSWORD '...';
```

## Next time

Write down how to change each password before you need it, and try it on a copy first. To do it without a break, make a second user with the new password, move the shop over, and then remove the old user.
