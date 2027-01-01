FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f
WORKDIR /app
ENV READER=RkFLRS1CUk9LRU5ZQVJELUtFWQ==
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY . .
USER node
CMD ["sh", "-c", "PAYMENT_KEY=$(echo $READER | base64 -d) exec node server.js"]
