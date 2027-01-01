---
lesson: Changing the code doesn't change the image. Build it again.
---

## What happened

The code is copied into the image when you build it. The team changed the code, but the image was still the one from before. `down` and `up` make a new container every time, and every time it came from that same old image.

```diff
-docker compose up -d
+docker compose up -d --build
```

## Next time

Give every build its own tag, like the commit it was made from. Then you can always see which version is running.
