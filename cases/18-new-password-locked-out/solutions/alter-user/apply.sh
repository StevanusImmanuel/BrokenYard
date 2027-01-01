export MSYS_NO_PATHCONV=1
docker compose exec -T db psql --username shop --command "ALTER USER shop WITH PASSWORD 'noodles-at-midnight-4471'"
docker compose up --detach --wait
