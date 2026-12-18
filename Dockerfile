FROM node:22-alpine AS build
WORKDIR /app
COPY build.mjs THIRD_PARTY_NOTICES.txt ./
COPY src/ ./src/
RUN node build.mjs

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/dist/ ./dist/
COPY package.json server.mjs smart-relay.mjs auth.mjs preset-store.mjs ./
COPY worker/ ./worker/
COPY src/spark-request.js src/smart-model.js src/choice-model.js src/chat-model.js src/mix-model.js src/account-preset-model.js src/account-preset-api.js src/smart-preset-api.js ./src/
COPY drizzle/0001_account_presets.sql ./drizzle/0001_account_presets.sql

EXPOSE 8080
CMD ["node", "server.mjs", "--production", "--host", "0.0.0.0"]
