---
lesson: Containers only find each other when they share a network.
---

## What happened

The shop was only on the front network, and the database only on the back one. They had nothing in common, so the name `db` didn't mean anything to the shop. The shop is the one in the middle, so it has to be on both.

```diff
 shop:
   networks:
     - front
+    - back
```

## Next time

Before you split a network, draw who has to talk to whom. Every line in that drawing needs a network, and everything without a line can stay apart.
