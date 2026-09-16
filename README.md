# TrustedInstaller

个人站点。两个域名共用同一套前端产物——主站放文章，下载站放资源文件，
浏览器端按 hostname 决定渲染哪一个，服务端不做跳转。

## 技术栈

| 层 | 选型 |
|---|---|
| 前端 | React 19 + TypeScript + Vite，路由用 react-router，样式是 CSS Modules 加一套设计变量 |
| 后端 | Fastify 5 + TypeScript，直接执行源码、没有构建产物，数据库用 `node:sqlite` |
| 内容 | Markdown 存库，经 remark/rehype 渲染，公式交给 KaTeX |
| 部署 | Docker Compose；Caddy 负责静态文件、反向代理与证书签发 |

## 目录

```
web/      前端。站点定义在 src/sites，页面在 src/pages，两者按功能分目录
server/   后端。路由、数据访问、认证各自分层
shared/   前后端共用的类型定义
deploy/   Dockerfile、compose、Caddy 配置，以及运维脚本
docs/     设计稿与运维、写作手册
```

## 本地开发

```bash
npm install
npm run dev        # 前端，http://localhost:5173
npm run dev:api    # 后端，另开一个终端
npm run seed       # 灌入示例数据，便于看效果
npm run check      # 类型检查
npm test           # 测试
```

`*.localhost` 会被浏览器解析到回环地址，所以下载站本地直接访问
`http://downloads.localhost:5173`，不必改 hosts。

## 部署

全新机器上把项目目录带过去，一条命令：

```bash
sudo MAIN_HOST=主站域名 DOWNLOADS_HOST=下载站域名 bash deploy/bootstrap.sh
```

它会依次完成项目归位、系统初始化、生成配置、构建启动，最后跑一遍就绪检查，
并列出还需要人工处理的事（DNS 解析、管理员密码、安全组）。每一步都幂等，
可以反复执行。

四个脚本职责不重叠：

| 脚本 | 管什么 |
|---|---|
| `deploy/bootstrap.sh` | 编排，全新机器的第一条命令 |
| `deploy/provision.sh` | 机器，系统层面的初始化 |
| `deploy/deploy.sh` | 代码，构建与启动 |
| `deploy/backup.sh` | 数据，每天由定时器调用 |

日常更新：

```bash
cd /srv/trustedinstaller && git pull
sudo bash deploy/deploy.sh
```

## 文档

| 文件 | 内容 |
|---|---|
| `docs/operations.md` | 部署、备份恢复、改密码、排障 |
| `docs/authoring.md` | 写文章与上传资源的约定 |
| `docs/design/` | 设计稿 |

## 许可

私有项目，保留所有权利。见 [LICENSE](LICENSE)。
