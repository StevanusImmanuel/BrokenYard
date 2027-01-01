# Checks that every case can use, because they all run the same shop.

ask_database() {
  docker exec "$DATABASE" sh -c 'psql --quiet --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" --command "$1"' sh "$1" >/dev/null
}

find_database() {
  DATABASE=$(container_for database) || { because "There's no database container running."; return 1; }
}

# A database that has only just started needs a moment.
database_is_up() { find_database && wait_for docker exec "$DATABASE" pg_isready --quiet --host 127.0.0.1; }

# Puts a product with a random name in the database. A page that only looks right won't have it.
add_product() {
  PRODUCT="Test item $RANDOM$RANDOM"
  # It may have been started a second ago, together with everything else.
  database_is_up || { [ -n "$WHY" ] || because "The database is running, but it isn't ready."; return 1; }
  ask_database "INSERT INTO products (name, price_cents) VALUES ('$PRODUCT', 100)" || { because "The database didn't take a test product."; return 1; }
}
remove_product() { ask_database "DELETE FROM products WHERE name = '$PRODUCT'"; }

product_shows() {
  case $(visit /products) in
    *"$PRODUCT"*) return 0 ;;
    "") because "The products page gives an error." ;;
    *) because "The page loads, but it doesn't show what's in the database." ;;
  esac
  return 1
}

products_load() {
  wait_for shop_answers || { because "Nothing answers on port $PORT. Is the shop running?"; return 1; }
  add_product || return 1
  product_shows
  result=$?
  remove_product
  return $result
}

# Running isn't enough when something starts, falls over and starts again.
shop_stays_up() {
  shop=$(container_for shop) || { because "The shop isn't running. Run docker compose logs shop to see why."; return 1; }
  wait_for shop_answers || { because "The shop's container is there, but nothing answers on port $PORT."; return 1; }
  before=$(docker inspect --format '{{ .State.StartedAt }}' "$shop")
  sleep 3
  { [ "$(docker inspect --format '{{ .State.StartedAt }}' "$shop")" = "$before" ] && container_for shop >/dev/null; } || { because "It started, but it didn't stay up."; return 1; }
}

# Asks for an address nobody else would, then looks for it in the log Nginx keeps of its visitors.
came_through_nginx() {
  proxy=$(container_for proxy) || { because "There's no Nginx container running."; return 1; }
  token="check-$RANDOM$RANDOM"
  visit "/?$token" >/dev/null
  sleep 1
  docker logs --tail 50 "$proxy" 2>&1 | grep -q "$token" || { because "Port $PORT answers, but the visit never reached Nginx."; return 1; }
}

# The image a container was made from. Building again can remove that exact one, even if nothing changed. Then it's the one with the same name.
image_of() {
  for image in "$(docker inspect --format '{{ .Image }}' "$1")" "$(docker inspect --format '{{ .Config.Image }}' "$1")"; do
    if docker image inspect "$image" >/dev/null 2>&1; then echo "$image"; return 0; fi
  done
  return 1
}
