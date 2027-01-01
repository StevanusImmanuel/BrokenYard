---
lesson: '"No such file" can be about the program on the first line.'
---

## What happened

Windows ends a line with two characters, and Linux with one. The extra one became part of the first line. So Linux didn't look for `/bin/sh`, but for `/bin/sh` with an invisible character behind it, and there's no such program.

```diff
-#!/bin/sh^M
+#!/bin/sh
```

## Next time

Put `*.sh text eol=lf` in a file called `.gitattributes`. Git then keeps the right line endings for everyone on the team, whatever laptop they have.
