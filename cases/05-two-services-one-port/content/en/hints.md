1. Run `docker compose up -d` and read the whole error. Which port is it about, and who has that port already?
2. In `8080:3000`, one number belongs to your laptop and the other to the container. Which is which?
3. Only the laptop's side has to be different. Under `admin` in `docker-compose.yml`, change `8080` to `8081`, and leave `3000` alone. Then run `docker compose up -d`.
