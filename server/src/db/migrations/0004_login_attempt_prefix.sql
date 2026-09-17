-- 登录失败改为按网段聚合计数。
--
-- 原先是按源 IP 精确匹配，攻击者轮换源地址就能完全绕过限流——渗透测试实测
-- 用 110 个别名 IP 连打，一次 429 都没触发。按 /24（IPv6 取 /64）聚合之后，
-- 换 IP 不再有用，攻击者得真的持有多个网段。
--
-- 不回填旧行：前缀的计算交给应用层（server/src/auth/rateLimit.ts 的 ipPrefix），
-- 在 SQL 里做 IPv6 展开很别扭。而这张表只保留 24 小时（pruneAttempts），
-- 新列生效后一天内旧行就自然清干净了。代价是部署当天已累积的失败次数会归零一次。

ALTER TABLE login_attempt ADD COLUMN ip_prefix TEXT;

-- 计数查询走这条：按网段 + 时间窗
CREATE INDEX login_attempt_prefix_idx ON login_attempt (ip_prefix, attempted_at);
