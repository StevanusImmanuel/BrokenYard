1. Compare `shop/settings.js` on your laptop with the one in the container: `docker compose exec shop cat settings.js`. Are they the same?
2. Look at `COPY` in `shop/Dockerfile`. When does the code get copied in: when the image is built, or when the container starts?
3. `docker compose up -d` doesn't build an image that's already there. Run `docker compose up -d --build` to make a new one from the fixed code.
