-- 初始结构。
--
-- 分类计数在设计稿里是 5+4+2+1=12、4+3+1=8，合计恰好等于总数，
-- 说明每篇文章、每个资源各自只归属一个分类，所以用单列外键而不是关联表。
-- 标签则是多对多，一篇可以挂多个。
--
-- 时间统一存 UTC 的 ISO 8601 字符串，带 Z 后缀，避免跨时区解析出歧义。

CREATE TABLE user (
  id            INTEGER PRIMARY KEY,
  username      TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  last_login_at TEXT
);

CREATE TABLE session (
  id         INTEGER PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  -- 只存令牌的 sha256，库被读走也无法直接冒充会话
  token_hash TEXT NOT NULL UNIQUE,
  csrf_token TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  expires_at TEXT NOT NULL,
  ip         TEXT,
  user_agent TEXT
);

CREATE INDEX session_expires_idx ON session (expires_at);

-- 登录失败记录放库里而不是内存，进程重启不该把计数清零
CREATE TABLE login_attempt (
  id           INTEGER PRIMARY KEY,
  ip           TEXT NOT NULL,
  username     TEXT,
  attempted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  succeeded    INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX login_attempt_ip_idx ON login_attempt (ip, attempted_at);

CREATE TABLE category (
  id         INTEGER PRIMARY KEY,
  scope      TEXT NOT NULL CHECK (scope IN ('article', 'resource')),
  slug       TEXT NOT NULL,
  name       TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  UNIQUE (scope, slug)
);

CREATE TABLE article (
  id           INTEGER PRIMARY KEY,
  slug         TEXT NOT NULL UNIQUE,
  title        TEXT NOT NULL,
  summary      TEXT NOT NULL DEFAULT '',
  -- 原文是唯一事实来源，渲染后的 HTML 不落库，
  -- 这样改进渲染器对全部历史文章立即生效，也免去清洗 HTML 这一步
  body_md      TEXT NOT NULL DEFAULT '',
  cover_path   TEXT,
  category_id  INTEGER REFERENCES category(id) ON DELETE SET NULL,
  status       TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  published_at TEXT,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX article_feed_idx ON article (status, published_at DESC);
CREATE INDEX article_category_idx ON article (category_id, published_at DESC);

CREATE TABLE tag (
  id   INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL
);

CREATE TABLE article_tag (
  article_id INTEGER NOT NULL REFERENCES article(id) ON DELETE CASCADE,
  tag_id     INTEGER NOT NULL REFERENCES tag(id) ON DELETE CASCADE,
  PRIMARY KEY (article_id, tag_id)
) WITHOUT ROWID;

CREATE INDEX article_tag_tag_idx ON article_tag (tag_id);

CREATE TABLE resource (
  id             INTEGER PRIMARY KEY,
  slug           TEXT NOT NULL UNIQUE,
  title          TEXT NOT NULL,
  description    TEXT NOT NULL DEFAULT '',
  category_id    INTEGER REFERENCES category(id) ON DELETE SET NULL,
  version        TEXT,
  -- 展示用的原始文件名与磁盘上的存储名分开，
  -- 存储名随机化，避免被人按文件名枚举
  file_name      TEXT NOT NULL,
  file_path      TEXT NOT NULL,
  file_ext       TEXT NOT NULL,
  mime_type      TEXT NOT NULL,
  -- 取自实际写入的字节数，不信 Content-Length
  byte_size      INTEGER NOT NULL,
  sha256         TEXT NOT NULL,
  download_count INTEGER NOT NULL DEFAULT 0,
  status         TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  published_at   TEXT,
  created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX resource_feed_idx ON resource (status, published_at DESC);
CREATE INDEX resource_category_idx ON resource (category_id, published_at DESC);

CREATE TABLE asset (
  id         INTEGER PRIMARY KEY,
  path       TEXT NOT NULL UNIQUE,
  mime_type  TEXT NOT NULL,
  byte_size  INTEGER NOT NULL,
  sha256     TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
