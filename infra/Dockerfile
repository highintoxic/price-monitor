FROM node:22-alpine AS base
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN corepack enable && pnpm install --frozen-lockfile
COPY . .

FROM base AS api
CMD ["pnpm", "dev:api"]

FROM base AS worker
CMD ["pnpm", "dev:worker"]
