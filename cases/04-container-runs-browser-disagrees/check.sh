# What has to work before case 04 counts as fixed. ./yard check runs this.

home_page_opens() {
  shop=$(container_for shop) || { because "The shop isn't running. Run docker compose logs shop to see why."; return 1; }
  # Borrowing the laptop's own network also gets you in, but it works differently on every system.
  docker port "$shop" | grep -q ":$PORT\$" || { because "The shop's container doesn't publish port $PORT anymore."; return 1; }
  # A shop that just started needs a moment. One that lets nobody in won't change its mind, so don't wait long.
  for _ in 1 2 3 4 5; do
    shop_answers && break
    sleep 1
  done
  case $(visit /) in
    *"Corner Shop"*) return 0 ;;
    *) because "The container is running, but nothing gets through on port $PORT."; return 1 ;;
  esac
}

step "The home page opens from your laptop" "The home page doesn't open from your laptop" 1 home_page_opens
step "Products load from the database" "Products don't load from the database" 2 products_load
