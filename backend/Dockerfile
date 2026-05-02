# backend/Dockerfile
FROM node:20-alpine

# Install chromium for whatsapp-web.js / puppeteer
RUN apk add --no-cache \
    chromium \
    nss \
    freetype \
    harfbuzz \
    ca-certificates \
    ttf-freefont

ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .

RUN mkdir -p /app/exports /app/whatsapp-session

EXPOSE 5000

CMD ["node", "server.js"]
