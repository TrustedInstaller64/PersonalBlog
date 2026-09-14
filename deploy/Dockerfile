# 两个目标共用一个文件：web 出静态产物，api 出运行时。
#
#   docker build --target web -t ti-web .
#   docker build --target api -t ti-api .
#
# 平时不需要手动执行，compose 会按各自的目标构建。

# ---------------------------------------------------------------- 依赖安装 ---
FROM node:26-bookworm-slim AS deps

WORKDIR /app

# 只拷清单文件，让这一层能被缓存住——改源码不必重装依赖
COPY package.json package-lock.json ./
COPY shared/package.json ./shared/
COPY server/package.json ./server/
COPY web/package.json ./web/

RUN npm ci --ignore-scripts

# ---------------------------------------------------------------- 前端构建 ---
FROM deps AS web-build

COPY tsconfig.base.json ./
COPY shared ./shared
COPY web ./web

RUN npm run build --workspace web

# -------------------------------------------------------------------- 前端 ---
FROM caddy:2-alpine AS web

COPY --from=web-build /app/web/dist /srv/www
COPY deploy/Caddyfile /etc/caddy/Caddyfile

# -------------------------------------------------------------------- 后端 ---
FROM node:26-bookworm-slim AS api

ENV NODE_ENV=production
WORKDIR /app

# 后端直接执行 TypeScript，没有构建产物，也就不存在产物与源码不一致的可能
COPY package.json package-lock.json ./
COPY shared/package.json ./shared/
COPY server/package.json ./server/
COPY web/package.json ./web/

RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

COPY tsconfig.base.json ./
COPY shared ./shared
COPY server ./server

# 库与上传文件都落在这里，compose 把它挂成命名卷，容器重建不丢
RUN useradd --system --uid 10001 --create-home app \
    && mkdir -p /app/server/data \
    && chown -R app:app /app/server/data

WORKDIR /app/server
EXPOSE 8787

USER app

CMD ["node", "src/main.ts"]
