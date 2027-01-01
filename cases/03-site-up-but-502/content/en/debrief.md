---
lesson: A 502 means the proxy is up, but nobody answered behind it.
---

## What happened

Nginx sent everyone to port 8080 of the shop, while the shop was listening on 3000. Both were healthy, and nobody was picking up in between. The 8080 you type in your browser is a different one: that's the port on your laptop, and it leads to Nginx.

```diff
 location / {
-  proxy_pass http://shop:8080;
+  proxy_pass http://shop:3000;
 }
```

## Next time

Write down which port each app listens on, in one place. And when you test a release, go in through the proxy, the way your visitors do.
