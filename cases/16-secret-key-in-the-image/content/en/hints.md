1. Run `docker history --no-trunc brokenyard-16-shop` and look for the key. Anyone who has the image can do that too. Which line in the Dockerfile put it there?
2. There's a second copy. Run `docker compose exec shop ls -a`. How did `.env` get in, and would `RUN rm .env` really take it out again?
3. Take the `ENV` line out of the Dockerfile, and make a file `shop/.dockerignore` with `.env` in it. Then hand over the key when the container starts: put `env_file: ./shop/.env` under `shop` in `docker-compose.yml`, and run `docker compose up -d --build`.
