# What has to work before case 12 counts as fixed. ./yard check runs this.
# shellcheck disable=SC2034
APPLY="Changed the Dockerfile? Run docker compose up -d --build, so there's a new image."
LIMIT=250

# Adds up every layer. What you delete in a later one is still in the image.
image_is_small() {
  shop=$(container_for shop) || { because "The shop isn't running. Run docker compose logs shop to see why."; return 1; }
  image=$(image_of "$shop") || { because "The shop's image isn't there anymore. Run docker compose up -d --build."; return 1; }
  total=0
  for bytes in $(docker history --human=false --format '{{ .Size }}' "$image"); do total=$((total + bytes)); done
  size=$((total / 1000000))
  say "  The image is $size MB."
  [ "$size" -lt "$LIMIT" ] || { because "That has to be under $LIMIT MB."; return 1; }
}

nothing_left_over() {
  found=$(docker exec "$shop" sh -c 'for one in .git .cache backup-before-the-sale.sql; do [ ! -e "$one" ] || echo "$one"; done' | tr '\n' ' ')
  [ -z "$found" ] || { because "Still in the image: $found"; return 1; }
}

shop_still_works() {
  products_load || return 1
  case $(visit /public/style.css) in
    "/* built */"*) return 0 ;;
    *) because "The shop opens, but without its styles. The build makes those."; return 1 ;;
  esac
}

step "The image is under 250 MB" "The image is too big" 1 image_is_small
step "No leftovers in the image" "There are leftovers in the image" 2 nothing_left_over
step "The shop still works, styles included" "The shop doesn't work the way it did" 3 shop_still_works
