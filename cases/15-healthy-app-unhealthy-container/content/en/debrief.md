---
lesson: A health check runs inside the container, with what's in there.
---

## What happened

The health check called `curl`, and this image doesn't have it. So the check failed every time, before it even got to the shop. Nginx waits until the shop is healthy, so it never started.

```diff
 healthcheck:
-  test: ["CMD", "curl", "--fail", "http://127.0.0.1:3000/health"]
+  test: ["CMD", "wget", "-qO-", "http://127.0.0.1:3000/health"]
```

## Next time

Test a health check both ways. It should pass when everything works, and fail when you take something away. One that always passes is worse than none.
