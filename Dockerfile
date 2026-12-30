# Ein Container für Backend + gebautes Frontend.
# Bauen:   docker build -t regalradar .
# Starten: docker compose up   (mit PostgreSQL, siehe docker-compose.yml)

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000
# Das Backend läuft mit tsx direkt aus den TypeScript-Quellen – einfach und für dieses Projekt ausreichend.
COPY --from=build /app /app
EXPOSE 3000
CMD ["npm", "start"]
