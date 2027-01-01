---
lesson: Say which version you run, so you can always go back to another one.
---

## What happened

Version 1.5 wanted to save something in a column the database doesn't have, so every order failed. And `latest` had moved along to 1.5, so the server had no idea what 1.4 was. With the version in `docker-compose.yml`, going back is one small change that everyone can see.

```diff
 shop:
-  image: corner-shop:latest
+  image: corner-shop:1.4
```

## Next time

Give every release a tag of its own, and write down the last one that worked. Going back is only this easy when the old version still understands the database, so make changes there in small steps that both versions can live with.
