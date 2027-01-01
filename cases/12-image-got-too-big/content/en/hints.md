1. Run `docker history brokenyard-12-shop`. It shows what every step adds to the image. Which steps are the big ones?
2. `COPY . .` copies the whole folder. Run `ls -lah shop` and see what's in there that the shop doesn't need. And what does `node build.js` leave behind?
3. Use two stages in the Dockerfile. The first one installs and builds. The second starts from a clean `node` image and only copies what the shop runs on, with `COPY --from=build`: `node_modules`, `built`, `public`, `package.json` and the `.js` files. Then run `docker compose up -d --build`.
