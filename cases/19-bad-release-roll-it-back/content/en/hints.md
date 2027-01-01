1. Run `docker image ls corner-shop`. You see every version this server has. Which one has the same ID as `latest`?
2. `latest` is a label that someone moves with every release. It doesn't mean newest, and it doesn't mean good. How would the next person know what's running?
3. Write the version in `docker-compose.yml`: change `corner-shop:latest` to `corner-shop:1.4`. Then run `docker compose up -d`. That only replaces the shop, so the database and its orders stay where they are.
