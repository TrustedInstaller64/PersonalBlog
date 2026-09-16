-- 蜜罐命中记录。
--
-- /admin 是个诱饵：那个登录页长得和真后台一模一样，但指向的接口
-- 永远不会放行。扫描器、撞库脚本、以及翻目录找后台的人都会撞上来，
-- 这里记下他们是谁、试了什么。
--
-- 凭据按原样存——这正是蜜罐的价值，你得知对方在猜什么。但要清楚
-- 这些密码多半来自别处泄露的库、属于毫不相干的人，所以：
--   1. 这张表要定期清（接口每次写入会顺手删掉过期的）
--   2. 别把它导出到任何地方，也别做二次分析后留档

CREATE TABLE honeypot_attempt (
  id         INTEGER PRIMARY KEY,
  ip         TEXT NOT NULL,
  username   TEXT,
  password   TEXT,
  user_agent TEXT,
  -- 客户端自称的来源，攻击者能随便填，仅作参考
  referer    TEXT,
  -- 请求路径。将来加别的诱饵（比如 /wp-login.php）时可以共用这张表
  path       TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX honeypot_attempt_time_idx ON honeypot_attempt (created_at);
CREATE INDEX honeypot_attempt_ip_idx ON honeypot_attempt (ip, created_at);
