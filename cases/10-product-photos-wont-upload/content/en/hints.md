1. Try to upload a photo, then run `docker compose logs shop`. `EACCES` means the shop isn't allowed to do something. In which folder?
2. Run `docker compose exec shop id` to see which user the shop is. Then run `docker compose exec shop sh -c "ls -ln /data"` to see who owns the folder.
3. In `shop/Dockerfile`, add `RUN mkdir -p /data/photos && chown node:node /data/photos` above `USER node`. Then run `docker compose down -v` and `docker compose up -d --build`, so the volume is made again with the new owner.
