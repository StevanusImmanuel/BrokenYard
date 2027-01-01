# What has to work before case 14 counts as fixed. ./yard check runs this.

works_through_nginx() {
  wait_for shop_answers || { because "Nothing answers on port $PORT."; return 1; }
  came_through_nginx && products_load
}

networks_of() { docker inspect --format '{{ range $name, $_ := .NetworkSettings.Networks }}{{ println $name }}{{ end }}' "$1" | grep .; }

kept_apart() {
  find_database && proxy=$(container_for proxy) || return 1
  for network in $(networks_of "$proxy"); do
    if networks_of "$DATABASE" | grep -qx "$network"; then because "They're both on $network."; return 1; fi
  done
}

step "Products load through Nginx" "Products don't load through Nginx" 1 works_through_nginx
step "Nginx and the database share no network" "Nginx can reach the database" 3 kept_apart
