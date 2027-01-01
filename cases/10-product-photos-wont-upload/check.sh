# What has to work before case 10 counts as fixed. ./yard check runs this.

survives_new_container() {
  shop=$(container_for shop) || { because "There's no shop container running."; return 1; }
  docker compose up --detach --no-deps --force-recreate "$(service_of "$shop")" >/dev/null 2>&1 || return 1
  { wait_for shop_answers && photo_opens; } || { because "The new container doesn't have the photo anymore."; return 1; }
  remove_photo
}

step "A photo uploads and opens again" "Uploading a photo doesn't work" 1 upload_works
step "The photo is still there in a new container" "The photo is gone in a new container" 3 survives_new_container
step "The shop doesn't run as root" "The shop runs as root" 2 not_root
step "The photos folder isn't open to everyone" "The photos folder is open to everyone" 3 folder_is_private
