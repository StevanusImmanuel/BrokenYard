# What has to work before case 05 counts as fixed. ./yard check runs this.

# Both run the same app, so look at what the page says.
shop_opens() {
  wait_for shop_answers || { because "Nothing answers on port 8080."; return 1; }
  case $(visit /) in
    *"Open until late"*) return 0 ;;
    *) because "Something answers on port 8080, but it isn't the shop."; return 1 ;;
  esac
}

admin_opens() {
  container_for admin >/dev/null || { because "The admin panel isn't running."; return 1; }
  add_product || return 1
  for _ in 1 2 3 4 5; do
    page=$(visit / 8081)
    [ -z "$page" ] || break
    sleep 1
  done
  remove_product
  case $page in
    *"Back office"*"$PRODUCT"*) return 0 ;;
    "") because "Nothing answers on port 8081." ;;
    *) because "Something answers on port 8081, but it isn't the admin panel." ;;
  esac
  return 1
}

both_come_back() {
  docker compose down >/dev/null 2>&1
  docker compose up --detach --wait >/dev/null 2>&1 || { because "docker compose up -d gives an error."; return 1; }
  shop_opens && admin_opens
}

step "The shop opens on port 8080" "The shop doesn't open on port 8080" 1 shop_opens
step "The admin panel opens on port 8081" "The admin panel doesn't open on port 8081" 1 admin_opens
step "Both start again after a stop" "They don't both start again after a stop" 2 both_come_back
