# What has to work before case 13 counts as fixed. ./yard check runs this.

report_opens() {
  # The last report may have taken the shop down, and that's no reason not to try this one.
  container_for shop >/dev/null || docker compose up --detach >/dev/null 2>&1
  wait_for shop_answers || { because "Nothing answers on port $PORT. Is the shop running?"; return 1; }
  shop=$(container_for shop) || { because "There's no shop container running."; return 1; }
  before=$(docker inspect --format '{{ .State.StartedAt }}' "$shop")
  say "  Opening the report three times. That takes a few seconds."
  for time in first second third; do
    case $(curl --silent --fail --noproxy '*' --max-time 60 "http://127.0.0.1:$PORT/report") in
      *"this month"*) ;;
      *) because "The $time time, the report didn't open.$(ran_out && echo ' The container ran out of memory.')"; return 1 ;;
    esac
  done
}
ran_out() { [ "$(docker inspect --format '{{ .State.OOMKilled }}' "$shop")" = true ] || [ "$(docker inspect --format '{{ .State.ExitCode }}' "$shop")" = 137 ]; }

never_ran_out() {
  ! ran_out && [ "$(docker inspect --format '{{ .State.StartedAt }}' "$shop")" = "$before" ] || { because "The container was killed and started again."; return 1; }
}

limit_is_set() {
  bytes=$(docker inspect --format '{{ .HostConfig.Memory }}' "$shop")
  [ "$bytes" -gt 0 ] || { because "The shop can use all the memory there is."; return 1; }
  [ "$bytes" -le 536870912 ] || { because "The limit is $((bytes / 1048576)) MB. It can be 512 MB at most."; return 1; }
}

step "The report opens three times in a row" "The report doesn't open three times in a row" 1 report_opens
step "The shop never runs out of memory" "The shop ran out of memory" 2 never_ran_out
step "There's still a limit, of 512 MB or less" "The memory limit isn't right" 3 limit_is_set
