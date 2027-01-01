1. Look inside the image on its own, with `docker run --rm brokenyard-09-shop ls`. Then look at the same folder the way Compose starts it, with `docker compose run --rm --no-deps shop ls`. What's the difference?
2. `volumes` in `docker-compose.yml` puts a folder from your laptop on top of `/app`. What happens to the files that were already in `/app`?
3. Take out the line with `./shop:/app`, because the code is already in the image. Or keep it and add `/app/node_modules` under it, so that folder gets a volume of its own. Then run `docker compose up -d`.
