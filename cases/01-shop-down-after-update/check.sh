# What has to work before case 01 counts as fixed. ./yard check runs this.

# A new container starts from the files in this folder. A fix made inside the old one is gone.
survives_restart() {
  shop=$(container_for shop) || { because "There's no shop container running."; return 1; }
  docker compose up --detach --no-deps --force-recreate "$(service_of "$shop")" >/dev/null 2>&1 || return 1
  wait_for products_load
}

step "Database is up" "The database isn't up" 1 database_is_up
step "Products load from the database" "Products don't load from the database" 2 products_load
step "The shop survives a restart" "The shop didn't survive a restart" 3 survives_restart
