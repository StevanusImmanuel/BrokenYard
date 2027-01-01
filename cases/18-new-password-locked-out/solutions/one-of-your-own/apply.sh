echo "DB_PASSWORD=miso-likes-batteries" >.env
export MSYS_NO_PATHCONV=1
docker compose exec -T db psql --username shop --command "ALTER USER shop WITH PASSWORD 'miso-likes-batteries'"
docker compose up --detach --wait
