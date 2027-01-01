1. Open the products page, then run `docker compose logs db`. The database does answer, but what does it say about the password?
2. PostgreSQL reads `POSTGRES_PASSWORD` when it makes its data, and never again. That data is in the volume `db-data`, from before the leak. So which password is in there?
3. Change it in the database itself. From inside its container you don't need a password: `docker compose exec db psql -U shop -c "ALTER USER shop WITH PASSWORD 'noodles-at-midnight-4471'"`. Use the one that's in `.env`.
