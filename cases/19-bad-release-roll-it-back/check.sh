# What has to work before case 19 counts as fixed. ./yard check runs this.

runs_the_old_release() {
  wait_for shop_answers || { because "Nothing answers on port $PORT. Is the shop running?"; return 1; }
  version=$(visit /version)
  [ "$version" = 1.4 ] || { because "It says $version."; return 1; }
}

takes_orders() {
  add_product || return 1
  order_product
  product_was_ordered
  result=$?
  # That takes the order away too.
  remove_product
  [ "$result" -eq 0 ] || because "We ordered something, and the shop didn't save it. Its logs say why."
  return "$result"
}

says_which_version() {
  shop=$(container_for shop) || { because "There's no shop container running."; return 1; }
  image=$(docker inspect --format '{{ .Config.Image }}' "$shop")
  case ${image##*/} in
    *:latest) ;;
    *:* | *@*) return 0 ;;
  esac
  because "It runs from $image. The next release would take its place, and you'd be back where you started."
  return 1
}

step "The shop says it's version 1.4" "The shop isn't on version 1.4" 1 runs_the_old_release
step "New orders go through" "New orders don't go through" 3 takes_orders
step "Every order from before is still there" "Orders are missing" 3 old_orders_are_there
step "docker-compose.yml says which version it is" "You can't tell which version it is" 3 says_which_version
