1. Put the two logs next to each other with `docker compose logs --timestamps`. When did the shop give up, and when was the database ready for visitors?
2. `depends_on` with just a name waits until the container has started. Is a database that has started also ready?
3. Give `db` a `healthcheck` that runs `pg_isready --host 127.0.0.1 --username shop`, and let the shop wait for it with `condition: service_healthy`. Or let Docker try the shop again with `restart: on-failure`. Both are fine.
