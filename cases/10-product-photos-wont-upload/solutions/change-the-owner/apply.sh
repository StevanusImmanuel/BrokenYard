# Or Git Bash on Windows changes the path.
export MSYS_NO_PATHCONV=1
docker compose exec --no-tty --user root shop chown node:node /data/photos
