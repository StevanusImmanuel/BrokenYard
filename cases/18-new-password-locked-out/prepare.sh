# The database from before the leak: with the old password, and with orders in it.
prepare() {
  # shellcheck source=/dev/null
  . .brokenyard/orders.sh
  DB_PASSWORD=corner-shop-2019 fill_orders
}

tidy_up() { return 0; }
