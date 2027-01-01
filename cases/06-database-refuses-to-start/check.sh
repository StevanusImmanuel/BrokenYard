# What has to work before case 06 counts as fixed. ./yard check runs this.

database_stays_up() {
  database_is_up || return 1
  was=$DATABASE
  sleep 3
  find_database && [ "$DATABASE" = "$was" ] || { because "It started, but it didn't stay up."; return 1; }
}

password_is_elsewhere() {
  password=$(docker exec "$DATABASE" sh -c 'printf %s "$POSTGRES_PASSWORD"')
  [ -n "$password" ] || return 0
  # Only lines about a password, because a short one could be part of any other word.
  ! cat docker-compose*.y*ml compose*.y*ml 2>/dev/null | grep -i password | grep -qF -- "$password"
}

# From inside its own container you never need one, so this goes in through the network.
asks_for_a_password() {
  address=$(docker inspect --format '{{ range .NetworkSettings.Networks }}{{ println .IPAddress }}{{ end }}' "$DATABASE" | grep . | sed -n 1p)
  answer=$(docker exec --env PGPASSWORD=wrong "$DATABASE" sh -c 'psql --host "$1" --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" --command "SELECT 1" 2>&1' sh "$address")
  case $answer in
    *"password authentication failed"*) return 0 ;;
    *) because "It let us in with the wrong password."; return 1 ;;
  esac
}

step "The database starts and stays up" "The database doesn't stay up" 1 database_stays_up
step "Products load from the database" "Products don't load from the database" 2 products_load
step "The password isn't in docker-compose.yml" "The password is written in docker-compose.yml" 3 password_is_elsewhere
step "The database still asks for a password" "The database doesn't ask for a password anymore" 3 asks_for_a_password
