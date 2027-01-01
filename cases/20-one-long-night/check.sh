# What has to work before case 20 counts as fixed. ./yard check runs this.
# shellcheck disable=SC2034
APPLY="Changed something? Run docker compose up -d --build, then docker compose restart web. Nginx only reads its settings when it starts."

loads_through_nginx() {
  wait_for shop_answers || { because "Nothing answers on port $PORT."; return 1; }
  came_through_nginx || return 1
  [ "$(status_of /)" != 502 ] || { because "Nginx answers with a 502."; return 1; }
  products_load
}

photos_work_safely() {
  upload_works || return 1
  shop=$(container_for shop) || { because "There's no shop container running."; return 1; }
  not_root && folder_is_private
}

survives_the_night() {
  say "  Adding a product, then redeploying. This takes a moment."
  add_product || return 1
  redeploy || { because "It didn't come back up after docker compose down."; return 1; }
  { database_is_up && wait_for loads_through_nginx_again; } || { because "It didn't come back up the way it was."; return 1; }
  product_shows || { because "The product we added is gone. So is every other change since the first start."; return 1; }
  remove_product
  photo_opens || { because "The photo we uploaded is gone."; return 1; }
  remove_photo
}
loads_through_nginx_again() { [ "$(status_of /products)" = 200 ]; }

step "Products load through Nginx" "Products don't load through Nginx" 1 loads_through_nginx
step "Photos upload, and nobody got more rights than they need" "Uploading photos isn't right yet" 2 photos_work_safely
step "Products and photos survive a redeploy" "A redeploy still loses things" 3 survives_the_night
