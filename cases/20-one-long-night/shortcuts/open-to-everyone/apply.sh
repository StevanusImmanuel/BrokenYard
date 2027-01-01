export MSYS_NO_PATHCONV=1
docker compose up --detach --build --force-recreate
docker compose exec -T --user root shop chmod 777 /data/photos
