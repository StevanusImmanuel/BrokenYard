FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS build
WORKDIR /app
COPY . .
RUN npm ci --ignore-scripts --no-audit --no-fund
RUN node build.js

FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/built ./built
COPY --from=build /app/public ./public
COPY --from=build /app/*.js /app/package.json ./
USER node
CMD ["node", "server.js"]
