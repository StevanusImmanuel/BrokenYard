# What's on the server: two releases, a label that points at the newest, and today's orders.
prepare() {
  # shellcheck source=/dev/null
  . .brokenyard/orders.sh
  fill_orders || return 1
  for release in 1.4 1.5; do
    docker image inspect "corner-shop:$release" >/dev/null 2>&1 ||
      docker build --label "com.docker.compose.project=$PROJECT" --build-arg "RELEASE=$release" --tag "corner-shop:$release" .brokenyard/code || return 1
  done
  docker tag corner-shop:1.5 corner-shop:latest
}

tidy_up() { return 0; }
