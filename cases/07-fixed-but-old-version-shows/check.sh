# What has to work before case 07 counts as fixed. ./yard check runs this.
# shellcheck disable=SC2034
APPLY="This one isn't about what's in the files. It's about what you run."

says_new_version() {
  wait_for shop_answers || { because "Nothing answers on port $PORT. Is the shop running?"; return 1; }
  version=$(visit /version)
  [ "$version" = 1.1 ] || { because "It says ${version:-nothing}."; return 1; }
}

# A container made again starts from the image. Anything changed inside the old one is gone.
survives_new_container() {
  shop=$(container_for shop) || { because "There's no shop container running."; return 1; }
  docker compose up --detach --no-deps --no-build --force-recreate "$(service_of "$shop")" >/dev/null 2>&1 || return 1
  says_new_version || { because "The new container is back to version ${version:-nothing}."; return 1; }
}

step "The shop says it's version 1.1" "The shop doesn't say it's version 1.1" 1 says_new_version
step "Products load from the database" "Products don't load from the database" 2 products_load
step "A new container is still version 1.1" "A new container isn't version 1.1" 2 survives_new_container
