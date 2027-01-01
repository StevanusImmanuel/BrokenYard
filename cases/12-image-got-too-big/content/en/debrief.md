---
lesson: Deleting something in a later step doesn't make the image smaller.
---

## What happened

`COPY . .` took everything along: the Git history, an old backup, and later what the build left behind. Every step is a layer, and a layer never gets smaller again. With a second stage you start clean and only copy what the shop needs to run.

```diff
-FROM node:24-alpine
+FROM node:24-alpine AS build
 WORKDIR /app
 COPY . .
 RUN npm ci
 RUN node build.js
+
+FROM node:24-alpine
+WORKDIR /app
+COPY --from=build /app/node_modules ./node_modules
+COPY --from=build /app/built ./built
```

## Next time

Keep a `.dockerignore` next to every Dockerfile, with at least `.git` in it. And let your pipeline print the size of the image, so you notice when it jumps.
