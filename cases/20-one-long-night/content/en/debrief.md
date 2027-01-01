---
lesson: Fix one thing, look again, and don't stop at the first green light.
---

## What happened

There were three problems in a row, and you could only see the next one after fixing the one in front. Nginx knocked on port 8080 while the shop was on 3000. The shop couldn't write in the photos folder, because that belonged to root. And the database kept its data in a volume without a name, so the next deploy would have wiped it.

```diff
-proxy_pass http://shop:8080;
+proxy_pass http://shop:3000;

+RUN mkdir -p /data/photos && chown node:node /data/photos
 USER node

 db:
   volumes:
+    - db-data:/var/lib/postgresql/data
```

## Next time

Write a short note while you still remember: what broke, who noticed, what happened when, what caused it, how you fixed it, and what you'll change. Nobody grades it, and it's not about who did it. It's for whoever is on call next time, and that may well be you.
