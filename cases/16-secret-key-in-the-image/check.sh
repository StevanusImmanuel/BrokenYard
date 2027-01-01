# What has to work before case 16 counts as fixed. ./yard check runs this.
# shellcheck disable=SC2034
APPLY="Changed the Dockerfile? Run docker compose up -d --build, so there's a new image."
# A made-up key. The second one is the same key in Base64, which hides nothing.
KEY=FAKE-BROKENYARD-KEY KEY64=RkFLRS1CUk9LRU5ZQVJELUtFWQ
# Plain bytes, because most of what's in an image isn't text.
has_key() { LC_ALL=C grep -aqF -e "$KEY" -e "$KEY64"; }

not_in_settings() {
  shop=$(container_for shop) || { because "The shop isn't running. Run docker compose logs shop to see why."; return 1; }
  image=$(image_of "$shop") || { because "The shop's image isn't there anymore. Run docker compose up -d --build."; return 1; }
  ! docker image inspect --format '{{ json .Config }}' "$image" | has_key || { because "docker inspect still shows the key."; return 1; }
  ! docker history --no-trunc "$image" | has_key || { because "docker history still shows the key."; return 1; }
}

# Takes the image apart and reads every layer, because that's what someone who finds the image can do too.
not_in_a_layer() {
  say "  Looking through every layer. This takes a moment."
  # Docker makes these files read-only. Without -f, rm asks about every single one.
  rm -rf .brokenyard/layers
  mkdir -p .brokenyard/layers
  docker save "$image" | tar -xf - -C .brokenyard/layers || { because "Couldn't take the image apart. Is there room on your disk?"; return 1; }
  find .brokenyard/layers -type f >.brokenyard/layer-list
  found=
  while read -r layer; do
    ! { gzip -dc "$layer" 2>/dev/null || cat "$layer"; } | has_key || found=yes
  done <.brokenyard/layer-list
  rm -rf .brokenyard/layers .brokenyard/layer-list
  [ -z "$found" ] || { because "The key is still in one of the layers."; return 1; }
}

payment_works() {
  redeploy || { because "It didn't come back up after docker compose down."; return 1; }
  wait_for shop_answers || { because "Nothing answers on port $PORT. Is the shop running?"; return 1; }
  case $(curl --silent --noproxy '*' --max-time 10 --data '' "http://127.0.0.1:$PORT/payments") in
    *Paid.*) return 0 ;;
    *) because "The card reader doesn't work. Run docker compose logs shop to see why."; return 1 ;;
  esac
}

step "The key isn't in the image's settings or history" "Anyone can read the key from the image" 1 not_in_settings
step "The key isn't in any layer" "The key is still in the image" 2 not_in_a_layer
step "A test payment goes through" "The shop can't take payments" 3 payment_works
