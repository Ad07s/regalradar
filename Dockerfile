# Ein Container für Backend und gebautes Frontend. Mit PostgreSQL starten: docker compose up --build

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
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
# Nur was das Backend zur Laufzeit braucht – ohne Vite, Tests und Linter
RUN npm ci --omit=dev -w @regalradar/api && npm cache clean --force
COPY apps/api apps/api
COPY --from=build /app/apps/web/dist apps/web/dist
RUN mkdir -p apps/api/data && chown node apps/api/data
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --start-period=20s CMD wget -qO- http://localhost:3000/api/health || exit 1
CMD ["npm", "start"]
