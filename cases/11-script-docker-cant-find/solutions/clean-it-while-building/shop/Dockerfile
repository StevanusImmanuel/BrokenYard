FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY . .
COPY --chmod=755 entrypoint.sh ./
RUN sed -i 's/\r$//' entrypoint.sh
USER node
ENTRYPOINT ["./entrypoint.sh"]
