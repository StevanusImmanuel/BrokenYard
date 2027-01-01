1. A 502 from Nginx means Nginx is fine, but it can't get an answer from the app behind it. So look at the road between the two.
2. Run `docker compose logs web` to see which address Nginx tried. Then run `docker compose logs shop`. Which port is the shop open on?
3. Fix the port in `proxy_pass`, in `nginx/shop.conf`. Then run `docker compose restart web`, because Nginx only reads its settings when it starts.
