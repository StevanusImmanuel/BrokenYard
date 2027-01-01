---
lesson: Docker only tells process 1 to stop. Make sure that's your app.
---

## What happened

Docker sends a container the signal `SIGTERM` when it has to stop. Here it went to the shell that runs `start.sh`, and a shell doesn't pass that on. So the shop never knew it had to save its last orders, and after ten seconds Docker killed everything. With `exec`, Node.js takes over from the shell and gets the signal itself.

```diff
 #!/bin/sh
 echo "Good morning! Opening the shop."
-node server.js
+exec node server.js
```

## Next time

Most teams test if their app starts, and nobody tests if it stops. Add that to your pipeline: stop the container, and check that it's quick and ends with exit code 0.
