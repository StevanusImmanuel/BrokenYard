1. Run `time docker compose stop shop`, then `docker inspect --format "{{.State.ExitCode}}" brokenyard-17-shop-1`. Ten seconds and exit code 137 means Docker gave up waiting and killed it. What was it waiting for?
2. Run `docker compose up -d`, then `docker compose exec shop ps`. Docker only tells process 1 to stop. Which process is that, and does it pass the message on to Node.js?
3. Put `exec` in front of `node server.js` in `shop/start.sh`. Then Node.js takes the place of the shell and becomes process 1 itself. Run `docker compose up -d --build` after that.
