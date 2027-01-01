1. Run `docker compose up -d` and read the first lines. Compose warns you about something before it starts. Then run `docker compose logs db` to see why the database quit.
2. `docker compose config` shows the values Compose ends up using. What's the password there?
3. The name in `.env` has to be exactly the one between the brackets in `docker-compose.yml`. Change `DB_PASS` in `.env` to `DB_PASSWORD`, then run `docker compose up -d`.
