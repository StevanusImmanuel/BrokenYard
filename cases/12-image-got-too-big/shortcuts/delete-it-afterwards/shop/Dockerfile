FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f
WORKDIR /app
COPY . .
RUN npm ci --ignore-scripts --no-audit --no-fund
RUN node build.js
RUN rm -r .git .cache backup-before-the-sale.sql
USER node
CMD ["node", "server.js"]
