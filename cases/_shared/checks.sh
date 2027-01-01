# Checks that every case can use, because they all run the same shop.

ask_database() {
  docker exec "$DATABASE" sh -c 'psql --quiet --tuples-only --no-align --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" --command "$1"' sh "$1"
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
  ask_database "INSERT INTO products (name, price_cents) VALUES ('$PRODUCT', 100)" >/dev/null || { because "The database didn't take a test product."; return 1; }
}
remove_product() { ask_database "DELETE FROM products WHERE name = '$PRODUCT'" >/dev/null; }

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

# A tiny picture that nobody else would upload, so we know it when we see it again.
upload_works() {
  wait_for shop_answers || { because "Nothing answers on port $PORT. Is the shop running?"; return 1; }
  printf '\211PNG\r\n\032\n check-%s' "$RANDOM$RANDOM" >.brokenyard/photo.png
  curl --silent --noproxy '*' --max-time 10 --form "photo=@.brokenyard/photo.png;type=image/png" "http://127.0.0.1:$PORT/photos" >/dev/null
  photo=$(visit /photos | grep -o '/photos/[0-9a-z-]*\.png' | sed -n 1p)
  { [ -n "$photo" ] && photo_opens; } || { because "We sent a photo, but the shop didn't save it."; return 1; }
}
photo_opens() { visit "$photo" >.brokenyard/photo-back.png && cmp -s .brokenyard/photo.png .brokenyard/photo-back.png; }
remove_photo() {
  shop=$(container_for shop)
  docker exec "$shop" sh -c 'rm "$PHOTOS/${1##*/}"' sh "$photo" >/dev/null 2>&1
  return 0
}

not_root() {
  user=$(docker exec "$shop" sh -c 'while read -r name id rest; do [ "$name" = Uid: ] && echo "$id"; done </proc/1/status')
  [ "$user" != 0 ] || { because "The shop runs as root again."; return 1; }
}

folder_is_private() {
  [ "$(docker exec "$shop" node -p 'require("fs").statSync(process.env.PHOTOS).mode & 2')" = 0 ] || { because "Every user in the container can write in the photos folder."; return 1; }
}

# --- Orders, in cases where the shop takes them ---

# Buys the product that add_product just made. Waits until the shop says it's done.
order_product() {
  number=$(ask_database "SELECT id FROM products WHERE name = '$PRODUCT'")
  curl --silent --noproxy '*' --max-time 20 --data "product=$number" "http://127.0.0.1:$PORT/orders" >/dev/null
}
product_was_ordered() { [ "$(ask_database "SELECT count(*) FROM orders JOIN products ON products.id = product_id WHERE name = '$PRODUCT'")" = 1 ]; }

# The orders from before the case started. Their codes are random, so nobody can put them back.
old_orders_are_there() {
  database_is_up || { [ -n "$WHY" ] || because "The database is running, but it isn't ready."; return 1; }
  all=$(grep -c . .brokenyard/orders)
  codes=$(tr -d '\r' <.brokenyard/orders | sed "s/.*/'&'/" | tr '\n' ',')
  left=$(ask_database "SELECT count(*) FROM orders WHERE code IN (${codes%,})")
  [ "$all" -gt 0 ] && [ "$left" -eq "$all" ] || { because "There were $all orders. $left of those are left. Run ./yard reset to get them back."; return 1; }
}
