1. Docker keeps what the last few health checks said. Run `docker inspect --format "{{json .State.Health}}" brokenyard-15-shop-1` and read the `Output`.
2. Do what the health check does: `docker compose exec shop curl --fail http://127.0.0.1:3000/health`. Is the shop the problem, or the command?
3. This image doesn't have `curl`, but it does have `wget`. Make the test in `docker-compose.yml` `["CMD", "wget", "-qO-", "http://127.0.0.1:3000/health"]`, then run `docker compose up -d`.
