# What has to work before case 11 counts as fixed. ./yard check runs this.
# shellcheck disable=SC2034
APPLY="Changed the script? It's inside the image, so run docker compose up -d --build."

script_runs() {
  shop=$(container_for shop) || return 1
  case $(visit /) in
    *"two for one on noodles"*) ;;
    *) because "The shop is open, but today's special isn't on the board. The script does that."; return 1 ;;
  esac
  [ "$(docker exec "$shop" node -p 'require("fs").readFileSync("entrypoint.sh", "utf8").includes("\r")')" = false ] || { because "The script in the container still has Windows line endings."; return 1; }
}

step "The shop starts and stays up" "The shop doesn't stay up" 1 shop_stays_up
step "Products load from the database" "Products don't load from the database" 2 products_load
step "entrypoint.sh still runs, with Linux line endings" "entrypoint.sh doesn't run the way it should" 3 script_runs
