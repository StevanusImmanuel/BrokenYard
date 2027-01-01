---
lesson: A container's files go when it goes. Keep data in a volume.
---

## What happened

The data lived with the container. `docker compose restart` keeps the container, but `docker compose down` removes it. A named volume keeps the files outside, so a new container can pick them up.

The old data isn't even gone yet. Every `down` left it in a volume with a long random name that nothing uses anymore. `docker volume ls` shows them.

```diff
 db:
   volumes:
+    - shop-data:/var/lib/postgresql/data

+volumes:
+  shop-data:
```

## Next time

A volume isn't a backup. `docker compose down -v` still deletes it, so back up the database too, and practice restoring it.
