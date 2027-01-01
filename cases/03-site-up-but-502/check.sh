# What has to work before case 03 counts as fixed. ./yard check runs this.
# shellcheck disable=SC2034
APPLY="Changed something? Run docker compose up -d, then docker compose restart web. Nginx only reads its settings when it starts."

home_page_opens() {
  wait_for shop_answers || { because "Nothing answers on port $PORT."; return 1; }
  came_through_nginx || return 1
  case $(visit /) in
    *"Corner Shop"*) return 0 ;;
    *) because "Nginx answers with a $(status_of /)."; return 1 ;;
  esac
}

# What's in the files has to be what's running.
survives_nginx_restart() {
  proxy=$(container_for proxy) || return 1
  docker restart "$proxy" >/dev/null || return 1
  wait_for home_page_opens && products_load
}

step "The home page opens through Nginx" "The home page doesn't open through Nginx" 1 home_page_opens
step "Products load through Nginx" "Products don't load through Nginx" 2 products_load
step "It still works after Nginx restarts" "It stopped working when Nginx restarted" 3 survives_nginx_restart
