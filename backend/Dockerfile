# syntax=docker/dockerfile:1

# Shared dependency layer for every stage
FROM node:24-alpine AS base
WORKDIR /app
ENV NPM_CONFIG_UPDATE_NOTIFIER=false

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

# Development image: nodemon + bind-mounted source from docker-compose.dev.yml
FROM base AS development
ENV NODE_ENV=development
EXPOSE 3000
CMD ["npm", "run", "dev"]

# Production image: runtime dependencies only, non-root user
FROM base AS production
ENV NODE_ENV=production
RUN npm prune --omit=dev \
  && npm cache clean --force \
  && mkdir -p /app/logs \
  && chown -R node:node /app/logs
USER node
EXPOSE 3000
CMD ["node", "index.js"]
