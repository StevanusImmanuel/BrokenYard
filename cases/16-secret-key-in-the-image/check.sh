# What has to work before case 16 counts as fixed. ./yard check runs this.
# shellcheck disable=SC2034
APPLY="Changed the Dockerfile? Run docker compose up -d --build, so there's a new image."
# A made-up key. The second one is the same key in Base64, which hides nothing.
KEY='FAKE-BROKENYARD-KEY|RkFLRS1CUk9LRU5ZQVJELUtFWQ'

not_in_settings() {
  shop=$(container_for shop) || { because "The shop isn't running. Run docker compose logs shop to see why."; return 1; }
  image=$(image_of "$shop") || { because "The shop's image isn't there anymore. Run docker compose up -d --build."; return 1; }
  ! docker image inspect --format '{{ json .Config }}' "$image" | grep -qE "$KEY" || { because "docker inspect still shows the key."; return 1; }
  ! docker history --no-trunc "$image" | grep -qE "$KEY" || { because "docker history still shows the key."; return 1; }
}

# Takes the image apart and reads every layer, because that's what someone who finds the image can do too.
not_in_a_layer() {
  say "  Looking through every layer. This takes a moment."
  # Left over from a check that was stopped halfway.
  [ ! -d .brokenyard/layers ] || rm -r .brokenyard/layers
  mkdir -p .brokenyard/layers
  docker save "$image" | tar -xf - -C .brokenyard/layers || { because "Couldn't take the image apart. Is there room on your disk?"; return 1; }
  find .brokenyard/layers -type f >.brokenyard/layer-list
  found=
  while read -r layer; do
    found=$(docker exec --interactive "$shop" node -e "$SEARCH" "$KEY" <"$layer")
    [ "$found" = no ] || break
  done <.brokenyard/layer-list
  rm -r .brokenyard/layers .brokenyard/layer-list
  case $found in
    no) return 0 ;;
    yes) because "The key is still in one of the layers." ;;
    *) because "Couldn't read the layers. Is the shop still running?" ;;
  esac
  return 1
}

# Says yes or no. Runs in the shop's container, because Git Bash takes minutes for this.
SEARCH='
const key = new RegExp(process.argv[1]);
let input, end = "", found = false;
const look = (part) => { const text = end + part.toString("latin1"); found ||= key.test(text); end = text.slice(-64); };
process.stdin.on("data", (part) => {
  if (!input) {
    const zipped = part[0] === 0x1f && part[1] === 0x8b;
    input = zipped ? require("node:zlib").createGunzip() : new (require("node:stream").PassThrough)();
    input.on("data", look).on("end", () => console.log(found ? "yes" : "no"));
  }
  if (!input.write(part)) { process.stdin.pause(); input.once("drain", () => process.stdin.resume()); }
}).on("end", () => (input ? input.end() : console.log("no")));
'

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
