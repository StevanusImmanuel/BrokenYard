# What has to work before case 18 counts as fixed. ./yard check runs this.
# shellcheck disable=SC2034
APPLY="Changed .env? Run docker compose up -d first, so the shop gets the new password."
OLD_PASSWORD=corner-shop-2019

# Over the network, the way the shop does it. From inside its own container, PostgreSQL never asks for a password.
can_log_in() { docker exec --env "PGPASSWORD=$1" "$DATABASE" sh -c 'psql --host "$(cat /etc/hostname)" --username shop --dbname shop --command "SELECT 1"' >/dev/null 2>&1; }

new_password_works() {
  shop=$(container_for shop) || { because "There's no shop container running."; return 1; }
  password=$(docker exec "$shop" node -p process.env.DB_PASSWORD)
  [ "$password" != "$OLD_PASSWORD" ] || { because "The shop uses the old password again, and that one leaked."; return 1; }
  can_log_in "$password" || { because "The database doesn't take the shop's password."; return 1; }
}

old_password_is_refused() { ! can_log_in "$OLD_PASSWORD" || { because "Anyone with the old password can still get in."; return 1; }; }

step "Products load again" "The shop still can't get in" 1 products_load
step "Every order is still there" "Orders are missing" 2 old_orders_are_there
step "The shop uses a new password" "The shop doesn't use a new password" 3 new_password_works
step "The old password doesn't work anymore" "The old password still works" 3 old_password_is_refused
