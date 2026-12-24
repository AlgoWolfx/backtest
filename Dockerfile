FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Sunucu yalnızca Node'un kendi modüllerini kullanır: çalışan imajda node_modules yok.
FROM node:24-alpine
WORKDIR /app
COPY package.json ./
COPY server ./server
COPY shared ./shared
COPY --from=build /app/dist ./dist
RUN mkdir /data && chown node:node /data
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 BACKTEST_ACCOUNTS=1 BACKTEST_DATA_DIR=/data BACKTEST_BARS_DIR=/bars
USER node
EXPOSE 3000
CMD ["node", "server/index.mjs"]
