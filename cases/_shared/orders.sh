# Orders from before the case started, for cases where you can't lose any. prepare.sh runs this.

# Opens the database by itself for the first time and puts orders in it. Skips that if there already is one.
fill_orders() {
  ! docker volume inspect "${PROJECT}_db-data" >/dev/null 2>&1 || return 0
  if ! docker compose up --detach --wait db || ! make_orders; then
    docker compose down --volumes >/dev/null 2>&1
    return 1
  fi
}

make_orders() {
  docker compose exec -T db psql --quiet --tuples-only --no-align --username shop --dbname shop --command "
    INSERT INTO orders (code, product_id, placed_at)
    SELECT upper(substr(md5(random()::text), 1, 6)), 1 + n % 8, now() - n * interval '37 minutes'
    FROM generate_series(1, 12) AS n
    RETURNING code" >.brokenyard/orders
}
