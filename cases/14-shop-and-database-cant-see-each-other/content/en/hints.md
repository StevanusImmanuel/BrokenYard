1. Run `docker compose logs shop` after you open the products page. The shop can't find anything called `db`. Who's on which network? `docker network inspect brokenyard-14_front` and `docker network inspect brokenyard-14_back` tell you.
2. Draw it: Nginx talks to the shop, and the shop talks to the database. Which one of the three has to be on both sides?
3. A container can be on more than one network. Add `back` to the `networks` of `shop` in `docker-compose.yml`, and leave Nginx and the database where they are. Then run `docker compose up -d`.
