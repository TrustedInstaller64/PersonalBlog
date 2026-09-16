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

# 两个数据目录各自挂成命名卷，容器重建不丢。
#
# /app/honeypot/data 是给蜜罐进程用的：它跟站点主库分属不同的卷，
# 那个进程因此没有任何路径能读到文章、会话或管理员密码——
# 镜像共用，卷不共用。
RUN useradd --system --uid 10001 --create-home app \
    && mkdir -p /app/server/data /app/honeypot/data \
    && chown -R app:app /app/server/data /app/honeypot/data

WORKDIR /app/server
EXPOSE 8787

USER app

# 蜜罐容器会用 command 覆盖成 node src/honeypot.ts
CMD ["node", "src/main.ts"]
