---
lesson: Exit code 137 means it was killed, usually for using too much memory.
---

## What happened

The report needed more memory than the shop was allowed to use. Linux then stops the process on the spot. The shop didn't get a chance to write anything down, so the log just stopped. The exit code was the only clue.

```diff
 shop:
-  mem_limit: 128m
-  memswap_limit: 128m
+  mem_limit: 448m
+  memswap_limit: 448m
```

## Next time

Measure memory while the heaviest thing you do is running, and set the limit a bit above that. And if one report needs this much, it may be time to read the orders one day at a time.
