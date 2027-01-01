---
lesson: Whatever goes into an image can be read by everyone who has it.
---

## What happened

The key was in there twice: in an `ENV` line, and in the `.env` file that `COPY . .` took along. Every step of a build is kept as a layer, so deleting the file later only hides it. A secret belongs to the place where the shop runs, and it arrives when the container starts.

```diff
 WORKDIR /app
-ENV PAYMENT_KEY=...
 COPY . .

 shop:
   build: ./shop
+  env_file: ./shop/.env
```

## Next time

Let your pipeline look for secrets before it pushes an image. And if a real key was ever in one, getting it out isn't enough: someone may have it already, so ask for a new key and switch the old one off.
