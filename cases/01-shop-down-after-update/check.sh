# What has to work before case 01 counts as fixed. ./yard check runs this.

database_is_up() {
  DATABASE=$(container_for database) || { because "There's no database container running."; return 1; }
  # A database that has only just started needs a moment.
  wait_for docker exec "$DATABASE" pg_isready --quiet --host 127.0.0.1
}

# Puts a product with a random name in the database, then looks for it in the shop.
# A page that only looks right doesn't have it.
products_load() {
  wait_for shop_answers || { because "Nothing answers on port $PORT. Is the shop running?"; return 1; }
  name="Test item $RANDOM$RANDOM"
  ask_database "INSERT INTO products (name, price_cents) VALUES ('$name', 100)" || { because "The database didn't take a test product."; return 1; }
  page=$(visit /products)
  ask_database "DELETE FROM products WHERE name = '$name'"
  case $page in
    *"$name"*) return 0 ;;
    "") because "The products page still gives an error." ;;
    *) because "The page loads, but it doesn't show what's in the database." ;;
  esac
  return 1
}

# A new container starts from the files in this folder. A fix made inside the old one is gone.
survives_restart() {
  shop=$(container_for shop) || { because "There's no shop container running."; return 1; }
  docker compose up --detach --no-deps --force-recreate "$(service_of "$shop")" >/dev/null 2>&1 || return 1
  wait_for products_load
}

ask_database() {
  docker exec "$DATABASE" sh -c 'psql --quiet --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" --command "$1"' sh "$1" >/dev/null
}

step "Database is up" "The database isn't up" 1 database_is_up
step "Products load from the database" "Products don't load from the database" 2 products_load
step "The shop survives a restart" "The shop didn't survive a restart" 3 survives_restart
