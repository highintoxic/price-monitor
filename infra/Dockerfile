FROM node:22-alpine AS base
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN corepack enable && pnpm install --frozen-lockfile
COPY . .

FROM base AS web-build
RUN pnpm build:web

FROM nginx:1.27-alpine AS web
COPY --from=web-build /app/apps/web/dist /usr/share/nginx/html
COPY infra/nginx.conf /etc/nginx/conf.d/default.conf

FROM base AS api
CMD ["pnpm", "exec", "tsx", "apps/api/src/main.ts"]

FROM base AS worker
CMD ["pnpm", "exec", "tsx", "apps/worker/src/main.ts"]
