# What has to work before case 02 counts as fixed. ./yard check runs this.

shop_is_up() { database_is_up && products_load; }

# The same two commands the team uses to deploy.
survives_redeploy() {
  say "  Adding a product, then redeploying. This takes a moment."
  add_product || return 1
  redeploy || { because "It didn't come back up after docker compose down."; return 1; }
  database_is_up && wait_for shop_answers || return 1
  if ! product_shows; then
    because "The shop is back, but the product we added before the redeploy is gone."
    return 1
  fi
  remove_product
}

step "The shop is up" "The shop isn't up" 1 shop_is_up
step "Products are still there after a redeploy" "Products don't survive a redeploy" 2 survives_redeploy
