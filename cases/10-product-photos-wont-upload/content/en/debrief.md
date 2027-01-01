---
lesson: When you change who runs the app, check who owns its folders.
---

## What happened

The shop runs as the user `node` now. But Docker made the folder for the volume, and what Docker makes belongs to root. So the shop could look, but it couldn't save anything. If the folder is already in the image with the right owner, a new volume takes that over.

```diff
 COPY . .
+RUN mkdir -p /data/photos && chown node:node /data/photos
 USER node
```

## Next time

After a change like this, try everything that writes a file: uploads, exports, logs. Reading almost always works, so you only notice it when someone saves something.
