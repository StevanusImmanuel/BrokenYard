---
lesson: Inside a container, 127.0.0.1 is the container, not your laptop.
---

## What happened

The shop only listened on `127.0.0.1`, which inside a container means the container itself. Publishing the port did bring visitors to the container, but the shop wasn't listening for anyone from outside. So Docker was right that it's running, and your browser was right that it couldn't get in.

```diff
 environment:
-  HOST: 127.0.0.1
+  HOST: 0.0.0.0
```

## Next time

Let the app listen on `0.0.0.0` inside its container, and decide who gets in with the port mapping. This one says `127.0.0.1:8080:3000`, so only your own laptop can visit.
