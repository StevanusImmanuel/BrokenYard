FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY . .
# A new volume takes over who owns this.
RUN mkdir -p /data/photos && chown node:node /data/photos
USER node
CMD ["node", "server.js"]
