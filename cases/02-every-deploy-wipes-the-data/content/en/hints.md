1. Add a product, then try `docker compose restart`. Now try `docker compose down` followed by `docker compose up -d`. What's different?
2. Where does PostgreSQL keep its files, and what happens to them when the container is removed?
3. Give the database a named volume at `/var/lib/postgresql/data`. It goes under `volumes:` of `db`, and its name goes in a `volumes:` list at the bottom of the file too.
