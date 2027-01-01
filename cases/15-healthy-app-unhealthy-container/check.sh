# What has to work before case 15 counts as fixed. ./yard check runs this.

health() { docker inspect --format '{{ if .State.Health }}{{ .State.Health.Status }}{{ else }}none{{ end }}' "$shop"; }
is_healthy() { [ "$(health)" = healthy ]; }
is_unhealthy() { [ "$(health)" = unhealthy ]; }

healthy_and_open() {
  shop=$(container_for shop) || { because "There's no shop container running."; return 1; }
  [ "$(health)" != none ] || { because "The shop doesn't have a health check anymore."; return 1; }
  # It may still be on its first few checks.
  for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do
    [ "$(health)" = starting ] || break
    sleep 2
  done
  is_healthy || { because "Docker says the shop is $(health)."; return 1; }
  container_for proxy >/dev/null || { because "The shop is healthy, but Nginx isn't running."; return 1; }
}

works_through_nginx() {
  wait_for shop_answers || { because "Nothing answers on port $PORT."; return 1; }
  came_through_nginx && products_load
}

notices_trouble() {
  find_database || return 1
  say "  Stopping the database for a moment, to see if the health check notices."
  docker stop "$DATABASE" >/dev/null
  noticed=no
  for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30; do
    if is_unhealthy; then noticed=yes; break; fi
    sleep 2
  done
  docker start "$DATABASE" >/dev/null
  [ "$noticed" = yes ] || { because "The database was gone for a minute, and the shop still counted as healthy."; return 1; }
  wait_for is_healthy || { because "The database is back, but the shop is still unhealthy."; return 1; }
}

step "The shop is healthy, and Nginx is up" "The shop isn't healthy, or Nginx isn't up" 1 healthy_and_open
step "Products load through Nginx" "Products don't load through Nginx" 2 works_through_nginx
step "The shop turns unhealthy without its database" "The health check doesn't notice when the database is gone" 3 notices_trouble
