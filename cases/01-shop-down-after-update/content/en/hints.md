1. Read the shop's logs. What address is it trying to reach?
2. Inside a container, `localhost` means that container. Is the database in there?
3. Containers on the same Compose network can call each other by service name. That's the name under `services:` in `docker-compose.yml`, not the one with a number that Docker Desktop shows.
