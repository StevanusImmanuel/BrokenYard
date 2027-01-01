1. Open the report, then run `docker inspect --format "{{.State.ExitCode}} {{.State.OOMKilled}}" brokenyard-13-shop-1`. What does exit code 137 mean?
2. Run `docker compose up -d`, then `docker stats` in a second terminal. Keep an eye on `MEM USAGE / LIMIT` while you open the report again. How close does it get?
3. Raise `mem_limit` and `memswap_limit` in `docker-compose.yml`. The report needs a bit more than 300 MB, and you can go up to `512m`. Or change `shop/report.js`, so it doesn't keep the whole month in memory.
