1. Visit the shop from inside its own container, with `docker compose exec shop wget -qO- http://127.0.0.1:3000`. Then visit it from your laptop. Which one works?
2. Run `docker compose logs shop` and look at the address in the first line. Who can reach that address?
3. Inside a container, `127.0.0.1` only means the container itself. Set `HOST` to `0.0.0.0` in `docker-compose.yml`, so the shop takes visitors from outside too. Then run `docker compose up -d`.
