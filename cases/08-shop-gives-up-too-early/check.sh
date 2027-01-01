# What has to work before case 08 counts as fixed. ./yard check runs this.

shop_gave_up() {
  id=$(docker ps --all --quiet --filter "label=com.docker.compose.project=$PROJECT" --filter "label=brokenyard.role=shop" | sed -n 1p)
  [ -n "$id" ] && [ "$(docker inspect --format '{{ .State.Status }} {{ .HostConfig.RestartPolicy.Name }}' "$id")" = "exited no" ]
}

# The way the server boots: nothing there yet, and one command.
starts_from_scratch() {
  say "  Taking everything down and starting from scratch. This can take a minute and a half."
  docker compose down --volumes >/dev/null 2>&1
  SECONDS=0
  docker compose up --detach >/dev/null 2>&1 || { because "docker compose up -d gives an error."; return 1; }
  until [ -n "$(visit /health)" ]; do
    if shop_gave_up; then because "The shop quit before the database was ready."; return 1; fi
    [ "$SECONDS" -lt 90 ] || { because "The shop still isn't open after 90 seconds."; return 1; }
    sleep 2
  done
}

# Taking the pause out makes this case go away, but not the problem.
restore_still_runs() {
  find_database || return 1
  case $(docker logs "$DATABASE" 2>&1) in
    *"The backup is back"*) ;;
    *) because "The database started without restoring the backup."; return 1 ;;
  esac
  cmp -s database/00-restore.sh .brokenyard/original/database/00-restore.sh || { because "database/00-restore.sh isn't the same anymore."; return 1; }
}

step "One start from scratch brings everything up" "Starting from scratch doesn't bring everything up" 1 starts_from_scratch
step "Products load from the database" "Products don't load from the database" 2 products_load
step "The backup is still restored first" "The backup isn't restored anymore" 3 restore_still_runs
