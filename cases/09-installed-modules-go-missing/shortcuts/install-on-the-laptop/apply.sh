# What npm install in the shop folder would leave behind.
box=$(docker create brokenyard-09-shop)
docker cp "$box:/app/node_modules" shop/node_modules
docker rm "$box"
docker compose up --detach
