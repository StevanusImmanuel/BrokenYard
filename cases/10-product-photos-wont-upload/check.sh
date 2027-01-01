# What has to work before case 10 counts as fixed. ./yard check runs this.

# A tiny picture that nobody else would upload, so we know it when we see it again.
upload_works() {
  wait_for shop_answers || { because "Nothing answers on port $PORT. Is the shop running?"; return 1; }
  printf '\211PNG\r\n\032\n check-%s' "$RANDOM$RANDOM" >.brokenyard/photo.png
  curl --silent --noproxy '*' --max-time 10 --form "photo=@.brokenyard/photo.png;type=image/png" "http://127.0.0.1:$PORT/photos" >/dev/null
  photo=$(visit /photos | grep -o '/photos/[0-9a-z-]*\.png' | sed -n 1p)
  { [ -n "$photo" ] && photo_opens; } || { because "We sent a photo, but the shop didn't save it."; return 1; }
}
photo_opens() { visit "$photo" >.brokenyard/photo-back.png && cmp -s .brokenyard/photo.png .brokenyard/photo-back.png; }

survives_new_container() {
  shop=$(container_for shop) || { because "There's no shop container running."; return 1; }
  docker compose up --detach --no-deps --force-recreate "$(service_of "$shop")" >/dev/null 2>&1 || return 1
  { wait_for shop_answers && photo_opens; } || { because "The new container doesn't have the photo anymore."; return 1; }
  shop=$(container_for shop)
  docker exec "$shop" sh -c 'rm "$PHOTOS/${1##*/}"' sh "$photo" >/dev/null 2>&1
  return 0
}

not_root() {
  user=$(docker exec "$shop" sh -c 'while read -r name id rest; do [ "$name" = Uid: ] && echo "$id"; done </proc/1/status')
  [ "$user" != 0 ] || { because "The shop runs as root again."; return 1; }
}

folder_is_private() {
  [ "$(docker exec "$shop" node -p 'require("fs").statSync(process.env.PHOTOS).mode & 2')" = 0 ] || { because "Every user in the container can write in the photos folder."; return 1; }
}

step "A photo uploads and opens again" "Uploading a photo doesn't work" 1 upload_works
step "The photo is still there in a new container" "The photo is gone in a new container" 3 survives_new_container
step "The shop doesn't run as root" "The shop runs as root" 2 not_root
step "The photos folder isn't open to everyone" "The photos folder is open to everyone" 3 folder_is_private
