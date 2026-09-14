/**
 * 灌入示例内容，用于本地开发和界面校对。
 *
 * 只在库中没有任何文章与资源时执行，避免把已有内容冲掉；
 * 确实需要重灌时加 --force。
 */
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { loadConfig } from "../config.ts";
import type { SqliteConnection } from "../db/driver.ts";
import { migrate } from "../db/migrate.ts";
import { openDatabase } from "../db/open.ts";

interface ArticleSeed {
  slug: string;
  title: string;
  summary: string;
  category: string;
  tags: string[];
  publishedAt: string;
  body: string;
}

interface ResourceSeed {
  slug: string;
  title: string;
  description: string;
  category: string;
  version: string | null;
  fileName: string;
  fileExt: string;
  mimeType: string;
  byteSize: number;
  publishedAt: string;
}

const ARTICLE_CATEGORIES = [
  { slug: "notes", name: "技术笔记" },
  { slug: "tutorial", name: "教程" },
  { slug: "essay", name: "随笔" },
  { slug: "picks", name: "资源推荐" },
];

const RESOURCE_CATEGORIES = [
  { slug: "software", name: "软件" },
  { slug: "tool", name: "工具" },
  { slug: "document", name: "文档" },
];

const ARTICLES: ArticleSeed[] = [
  {
    slug: "docker-personal-notes",
    title: "使用 Docker 搭建个人笔记系统",
    summary: "记录如何使用 Docker 快速部署一个属于自己的笔记系统，包含数据持久化，反向代理等内容。",
    category: "tutorial",
    tags: ["Docker", "教程"],
    publishedAt: "2026-05-28T09:30:00Z",
    body: `自建笔记服务最省事的方式是用 Docker 起一个容器，把数据目录挂出来，再交给反向代理处理证书。

## 目录规划

数据与配置分开存放，升级镜像时只替换容器，不动挂载卷：

\`\`\`bash
mkdir -p /srv/notes/{data,config}
\`\`\`

## compose 文件

\`\`\`yaml
services:
  notes:
    image: example/notes:latest
    restart: unless-stopped
    volumes:
      - ./data:/app/data
    environment:
      TZ: Asia/Shanghai
\`\`\`

## 几点经验

- 数据卷一定要用宿主机路径而不是匿名卷，否则 \`docker compose down\` 之后找不回数据
- 反向代理转发时记得带上 \`X-Forwarded-Proto\`，否则应用生成的链接会是 http
- 定期用 \`docker compose exec\` 进容器检查磁盘占用`,
  },
  {
    slug: "hexo-next-blog",
    title: "Hexo + Next 主题搭建个人博客",
    summary: "从零开始搭建一个简洁、高效、美观的个人博客。",
    category: "tutorial",
    tags: ["Hexo", "博客"],
    publishedAt: "2026-05-22T14:10:00Z",
    body: `静态博客的好处是部署简单、访问快，代价是写作之外的事都得自己管。

## 初始化

\`\`\`bash
npm install -g hexo-cli
hexo init blog && cd blog
npm install
\`\`\`

## 换成 Next 主题

主题配置里最值得改的是菜单和代码高亮，其余保持默认即可。

## 部署

生成静态文件后同步到服务器的站点目录：

\`\`\`bash
hexo generate
rsync -av --delete public/ server:/srv/blog/
\`\`\``,
  },
  {
    slug: "mac-efficiency-tools",
    title: "Mac 上的效率工具推荐",
    summary: "分享一些我在 macOS 上常用的提升效率的小工具。",
    category: "essay",
    tags: ["工具", "随笔"],
    publishedAt: "2026-05-18T20:05:00Z",
    body: `用了几年 macOS，留下来的工具不多，都是解决了具体问题的。

## 窗口管理

系统自带的分屏够用，但多显示器下还是需要更细的快捷键控制。

## 剪贴板历史

写代码时经常要来回粘贴几段内容，有历史记录会方便很多。注意选本地存储、不上传的。

## 终端

比起功能，更在意启动速度和字体渲染。配置放在 dotfiles 里，换机器时一条命令装好。`,
  },
  {
    slug: "wireguard-tunnel",
    title: "WireGuard 搭建内网穿透",
    summary: "使用 WireGuard 搭建安全、快速的内网穿透方案。",
    category: "tutorial",
    tags: ["WireGuard", "内网穿透"],
    publishedAt: "2026-05-12T11:45:00Z",
    body: `WireGuard 的配置比 OpenVPN 短得多，内核态实现也让吞吐高不少。

## 生成密钥

\`\`\`bash
wg genkey | tee private.key | wg pubkey > public.key
\`\`\`

## 服务端

\`\`\`ini
[Interface]
Address = 10.8.0.1/24
ListenPort = 51820
PrivateKey = <服务端私钥>

[Peer]
PublicKey = <客户端公钥>
AllowedIPs = 10.8.0.2/32
\`\`\`

## 注意事项

- 云厂商的安全组要放行 UDP 端口，只开 TCP 是不够的
- \`AllowedIPs\` 写错会静默丢包，排查时先看 \`wg show\` 的握手时间`,
  },
  {
    slug: "sqlite-wal-mode",
    title: "SQLite 的 WAL 模式到底解决了什么",
    summary: "从读写锁的角度理解 write-ahead logging 带来的并发改善。",
    category: "notes",
    tags: ["SQLite", "数据库"],
    publishedAt: "2026-05-06T10:20:00Z",
    body: `默认的回滚日志模式下，写事务会阻塞所有读操作。WAL 把改动追加到单独的日志文件，读操作继续访问主库文件，读写因此不再互斥。

## 代价

- 多出 \`-wal\` 和 \`-shm\` 两个文件，备份时要一起考虑
- 日志需要定期 checkpoint 才会合并回主库
- 必须放在本地文件系统，网络盘上不能开

## 一条实用的配置

\`\`\`sql
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA busy_timeout = 5000;
\`\`\`

\`synchronous\` 降到 NORMAL 后，断电可能丢掉最后几个已提交事务，但不会损坏数据库。对博客这类场景是合适的取舍。`,
  },
  {
    slug: "linux-server-setup",
    title: "从零配置一台 Linux 服务器",
    summary: "新机器到手后的常规动作：用户、密钥、更新、时区与日志。",
    category: "tutorial",
    tags: ["Linux", "运维"],
    publishedAt: "2026-04-20T16:00:00Z",
    body: `拿到一台全新机器后，按固定顺序过一遍，能省掉后面很多麻烦。

## 顺序

1. 更新系统并开启安全更新
2. 建普通用户并配好密钥登录
3. 关掉密码认证
4. 校对时区与时间同步
5. 配好日志轮转

第 5 条最容易被跳过，也最容易在几个月后变成事故。`,
  },
  {
    slug: "docker-image-size",
    title: "为什么 Docker 镜像会越做越大",
    summary: "从层缓存、构建上下文和依赖安装方式三个角度找原因。",
    category: "notes",
    tags: ["Docker", "镜像"],
    publishedAt: "2026-04-12T09:15:00Z",
    body: `镜像体积的问题几乎总是出在三处。

## 构建上下文

\`.dockerignore\` 没写全，\`node_modules\` 和 \`.git\` 被打进上下文，即使最后没进镜像，构建也会慢得离谱。

## 层没有合并

\`RUN\` 指令每条一层，装完包再删缓存这种写法，删掉的文件仍然留在上一层里。

## 用了完整基础镜像

编译期需要的东西运行期往往不需要，多阶段构建能把最终镜像压到十分之一。`,
  },
  {
    slug: "cache-invalidation",
    title: "缓存失效的三种策略",
    summary: "过期、主动失效与版本号，各自的适用场景与坑。",
    category: "notes",
    tags: ["缓存", "架构"],
    publishedAt: "2026-04-04T15:30:00Z",
    body: `缓存难的不是缓存本身，是失效。

## 过期时间

实现最简单，代价是一段时间内的数据不一致。适合对实时性要求不高的场景。

## 主动失效

写入时删掉对应缓存。问题在于并发下的顺序：删缓存和写数据库之间如果有别的请求读进来，会把旧值又写回去。

## 版本号

把版本拼进缓存键，旧版本自然过期。代价是键的数量会增长，需要配合淘汰策略。`,
  },
  {
    slug: "terminal-workflow",
    title: "我的终端配置与工作流",
    summary: "一些让日常操作少敲几个键的习惯。",
    category: "essay",
    tags: ["终端", "随笔"],
    publishedAt: "2026-03-26T21:00:00Z",
    body: `配置越简单越好，换机器时能快速重建。

## 几个习惯

- 历史搜索用模糊匹配，比按上下键快得多
- 长命令先写成脚本再执行，方便复用也方便检查
- 别名只给高频且不会记错的命令加，加多了反而要想半天`,
  },
  {
    slug: "linux-permissions",
    title: "理解 Linux 文件权限",
    summary: "把 rwx、umask 与特殊位串起来看。",
    category: "notes",
    tags: ["Linux", "权限"],
    publishedAt: "2026-03-18T13:40:00Z",
    body: `权限位看上去简单，实际用起来容易混淆的是目录上的含义。

## 目录上的 rwx

- \`r\` 能列出目录内容
- \`w\` 能在目录里创建和删除文件
- \`x\` 能进入目录，也是访问其中文件的前提

只有 \`r\` 没有 \`x\` 时，\`ls\` 能看到文件名，但读不到任何文件的信息。

## umask

新建文件的权限是默认权限减掉 umask。常见的 \`022\` 对应目录 755、文件 644。`,
  },
  {
    slug: "books-worth-reading",
    title: "值得一读的技术书籍",
    summary: "几本读完之后会改变做事方式的书。",
    category: "picks",
    tags: ["读书", "资源"],
    publishedAt: "2026-03-10T08:50:00Z",
    body: `技术书分两类：查手册的和改观念的。下面这几本属于后者。

## 系统设计

讲的是取舍而不是答案。看完之后遇到架构问题会先问约束是什么。

## 调试方法

与其记住各种工具，不如建立一套定位问题的流程。

## 编程语言实现

即使不写编译器，了解词法分析和语法分析也能让日常处理的解析问题变得简单。`,
  },
  {
    slug: "http3-quic",
    title: "HTTP/3 与 QUIC 改变了什么",
    summary: "从队头阻塞和连接建立两个问题出发理解新一代传输协议。",
    category: "notes",
    tags: ["网络", "协议"],
    publishedAt: "2026-03-02T19:20:00Z",
    body: `HTTP/2 解决了应用层的队头阻塞，但 TCP 层的还在：一个丢包会让整条连接上的所有流一起等。

QUIC 把流的概念下沉到传输层，每个流独立重传，互不影响。

另外它把 TLS 握手合并进连接建立，首次连接少一个往返，重连可以做到零往返。

代价是跑在 UDP 上，中间设备对 UDP 的处理策略千差万别，实际部署时经常需要回落。`,
  },
];

const RESOURCES: ResourceSeed[] = [
  {
    slug: "theme-source",
    title: "TrustedInstaller 主题源码",
    description: "基于 Hexo + Next 的个人博客主题源码。",
    category: "software",
    version: "1.4.0",
    fileName: "trustedinstaller-theme.zip",
    fileExt: "zip",
    mimeType: "application/zip",
    byteSize: 1258291,
    publishedAt: "2026-05-20T10:00:00Z",
  },
  {
    slug: "efficiency-kit",
    title: "效率工具箱 v1.0",
    description: "收集整理的常用效率工具合集。",
    category: "tool",
    version: "1.0",
    fileName: "效率工具箱.zip",
    fileExt: "zip",
    mimeType: "application/zip",
    byteSize: 9017753,
    publishedAt: "2026-05-18T10:00:00Z",
  },
  {
    slug: "command-cheatsheet",
    title: "常用命令速查表",
    description: "整理的开发常用命令速查表（PDF）。",
    category: "document",
    version: null,
    fileName: "常用命令速查表.pdf",
    fileExt: "pdf",
    mimeType: "application/pdf",
    byteSize: 629145,
    publishedAt: "2026-05-15T10:00:00Z",
  },
  {
    slug: "wireguard-template",
    title: "WireGuard 配置模板",
    description: "WireGuard 快速配置模板，开箱即用。",
    category: "tool",
    version: "1.1",
    fileName: "wireguard-template.zip",
    fileExt: "zip",
    mimeType: "application/zip",
    byteSize: 943718,
    publishedAt: "2026-05-12T10:00:00Z",
  },
  {
    slug: "nginx-samples",
    title: "Nginx 配置示例集",
    description: "反向代理、静态站点与限流的配置片段。",
    category: "software",
    version: "2.0",
    fileName: "nginx-samples.zip",
    fileExt: "zip",
    mimeType: "application/zip",
    byteSize: 524288,
    publishedAt: "2026-05-04T10:00:00Z",
  },
  {
    slug: "compose-templates",
    title: "Docker Compose 模板集",
    description: "常见自建服务的编排文件，改改就能用。",
    category: "software",
    version: "1.2",
    fileName: "compose-templates.zip",
    fileExt: "zip",
    mimeType: "application/zip",
    byteSize: 3145728,
    publishedAt: "2026-04-26T10:00:00Z",
  },
  {
    slug: "monitor-scripts",
    title: "系统监控脚本",
    description: "磁盘、内存与进程的轻量监控脚本。",
    category: "tool",
    version: "1.0",
    fileName: "monitor-scripts.sh",
    fileExt: "sh",
    mimeType: "text/x-shellscript",
    byteSize: 20480,
    publishedAt: "2026-04-16T10:00:00Z",
  },
  {
    slug: "shell-toolbox",
    title: "Shell 脚本工具箱",
    description: "日常运维常用的脚本集合。",
    category: "software",
    version: "3.1",
    fileName: "shell-toolbox.zip",
    fileExt: "zip",
    mimeType: "application/zip",
    byteSize: 1572864,
    publishedAt: "2026-04-08T10:00:00Z",
  },
];

const config = loadConfig();
const db = openDatabase(config.databasePath);
migrate(db);

const force = process.argv.includes("--force");
if (!force && hasContent(db)) {
  console.log("库中已有内容，未做改动。要覆盖请加 --force。");
  db.close();
  process.exit(0);
}

seedCategories(db);
seedArticles(db);
seedResources(db);

db.close();
console.log(
  `已写入 ${ARTICLES.length} 篇文章、${RESOURCES.length} 个资源、` +
    `${ARTICLE_CATEGORIES.length + RESOURCE_CATEGORIES.length} 个分类。`,
);

function hasContent(db: SqliteConnection): boolean {
  const row = db
    .prepare("SELECT (SELECT COUNT(*) FROM article) + (SELECT COUNT(*) FROM resource) AS total")
    .get<{ total: number }>();
  return (row?.total ?? 0) > 0;
}

function seedCategories(db: SqliteConnection): void {
  const insert = db.prepare(
    "INSERT INTO category (scope, slug, name, sort_order) VALUES (?, ?, ?, ?)",
  );

  ARTICLE_CATEGORIES.forEach((category, index) => {
    insert.run("article", category.slug, category.name, index);
  });
  RESOURCE_CATEGORIES.forEach((category, index) => {
    insert.run("resource", category.slug, category.name, index);
  });
}

function seedArticles(db: SqliteConnection): void {
  const categoryId = categoryLookup(db, "article");
  const insertArticle = db.prepare(
    `INSERT INTO article (slug, title, summary, body_md, category_id, status, published_at)
     VALUES (?, ?, ?, ?, ?, 'published', ?)`,
  );
  const insertTag = db.prepare("INSERT OR IGNORE INTO tag (slug, name) VALUES (?, ?)");
  const findTag = db.prepare("SELECT id FROM tag WHERE slug = ?");
  const linkTag = db.prepare(
    "INSERT OR IGNORE INTO article_tag (article_id, tag_id) VALUES (?, ?)",
  );

  for (const article of ARTICLES) {
    const result = insertArticle.run(
      article.slug,
      article.title,
      article.summary,
      article.body,
      categoryId(article.category) ?? null,
      article.publishedAt,
    );

    for (const tagName of article.tags) {
      const tagSlug = slugifyTag(tagName);
      insertTag.run(tagSlug, tagName);
      const tag = findTag.get<{ id: number }>(tagSlug);
      if (tag !== undefined) {
        linkTag.run(result.lastInsertRowid, tag.id);
      }
    }
  }
}

function seedResources(db: SqliteConnection): void {
  const categoryId = categoryLookup(db, "resource");
  const insert = db.prepare(
    `INSERT INTO resource
       (slug, title, description, category_id, version, file_name, file_path,
        file_ext, mime_type, byte_size, sha256, status, published_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?)`,
  );

  for (const resource of RESOURCES) {
    const relativePath = `files/${resource.slug}/${resource.fileName}`;
    const absolutePath = resolve(config.uploadsDir, relativePath);

    mkdirSync(dirname(absolutePath), { recursive: true });
    const payload = Buffer.alloc(resource.byteSize, 0);
    writeFileSync(absolutePath, payload);

    insert.run(
      resource.slug,
      resource.title,
      resource.description,
      categoryId(resource.category) ?? null,
      resource.version,
      resource.fileName,
      relativePath,
      resource.fileExt,
      resource.mimeType,
      resource.byteSize,
      createHash("sha256").update(payload).digest("hex"),
      resource.publishedAt,
    );
  }
}

function categoryLookup(db: SqliteConnection, scope: string): (slug: string) => number | undefined {
  const rows = db
    .prepare("SELECT id, slug FROM category WHERE scope = ?")
    .all<{ id: number; slug: string }>(scope);
  const map = new Map(rows.map((row) => [row.slug, row.id]));
  return (slug: string) => map.get(slug);
}

/** 标签名多为中文，slug 只用于查询，用拼音不现实，直接保留原文并做安全化 */
function slugifyTag(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, "-");
}
