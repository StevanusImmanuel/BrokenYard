export MSYS_NO_PATHCONV=1
docker compose exec -T db sh -c 'sed -i "s/scram-sha-256/trust/" "$PGDATA/pg_hba.conf"'
docker compose restart db
