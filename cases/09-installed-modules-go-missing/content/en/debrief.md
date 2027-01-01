---
lesson: A folder you mount covers what was there. It doesn't mix.
---

## What happened

The packages were in the image all along, in `/app/node_modules`. Then `./shop:/app` put the folder from your laptop on top of `/app`. That folder has no `node_modules`, so the shop couldn't see them anymore.

```diff
 shop:
   build: ./shop
-  volumes:
-    - ./shop:/app
```

## Next time

Mounting your code is handy while you're working on it. Keep that in a separate file, like `docker-compose.override.yml`, so it never ends up on the server.
