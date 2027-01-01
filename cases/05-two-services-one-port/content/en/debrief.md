---
lesson: Two containers can share a port number. Your laptop can't.
---

## What happened

The shop and the admin panel both asked for port 8080 on your laptop. The shop was first, so the admin panel couldn't start. Inside, they can both use 3000, because every container has its own set of ports.

```diff
 admin:
   ports:
-    - "127.0.0.1:8080:3000"
+    - "127.0.0.1:8081:3000"
```

## Next time

List the ports your project uses in the README. And when something says "port is already allocated", `docker ps` shows who has it.
