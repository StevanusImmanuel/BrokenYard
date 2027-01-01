---
lesson: A container that has started isn't always ready.
---

## What happened

The database's container was running, but PostgreSQL was still restoring the backup. The shop tried once, got no answer, and quit. A health check makes the shop wait for the right moment. A restart policy lets it try again until it works.

```diff
 shop:
   depends_on:
-    - db
+    db:
+      condition: service_healthy
 db:
+  healthcheck:
+    test: ["CMD", "pg_isready", "--host", "127.0.0.1", "--username", "shop"]
```

## Next time

Databases also go away in the middle of the day, for an update or a hiccup. An app that tries again by itself gets through that too, so it's worth building in.
