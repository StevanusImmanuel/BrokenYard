# What has to work before case 17 counts as fixed. ./yard check runs this.
# shellcheck disable=SC2034
APPLY="Changed start.sh or the Dockerfile? Run docker compose up -d --build, so there's a new image."

# Someone orders, and right after that the shop has to close.
stops_in_time() {
  shop=$(container_for shop) || { because "The shop isn't running. Run docker compose logs shop to see why."; return 1; }
  wait_for shop_answers || { because "Nothing answers on port $PORT. Is the shop running?"; return 1; }
  add_product || return 1
  say "  Placing an order, and stopping the shop. This takes a moment."
  order_product
  case $(visit /orders) in
    *"$PRODUCT"*) ;;
    *) because "The shop didn't take our order."; return 1 ;;
  esac
  before=$(date +%s)
  docker stop "$shop" >/dev/null
  took=$(($(date +%s) - before))
  exit_code=$(docker inspect --format '{{ .State.ExitCode }}' "$shop")
  docker start "$shop" >/dev/null
  [ "$took" -lt 8 ] || { because "Stopping took $took seconds. Docker asked nicely, and in the end it pulled the plug."; return 1; }
}

stops_cleanly() { [ "$exit_code" = 0 ] || { because "It ended with exit code $exit_code."; return 1; }; }

order_is_saved() { product_was_ordered || { because "We ordered something right before the shop stopped, and that order is gone."; return 1; }; }

step "The shop stops in under 8 seconds" "The shop takes too long to stop" 1 stops_in_time
step "It ends with exit code 0" "It doesn't end the way it should" 2 stops_cleanly
step "The last order gets saved" "The last order gets lost" 3 order_is_saved
# Also when a step failed halfway.
[ -z "${PRODUCT:-}" ] || remove_product
