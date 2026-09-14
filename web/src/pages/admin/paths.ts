/**
 * 后台的地址前缀集中在这里，改一处就能整体挪走，不必翻遍各处链接。
 *
 * 换个不显眼的路径只是减少被扫描到的概率，不是防护本身——
 * 真正的防线是登录限流与密码强度，别把地址当成安全边界。
 */
export const ADMIN_BASE = "/Servicemanager";

export const adminPaths = {
  articles: `${ADMIN_BASE}/articles`,
  newArticle: `${ADMIN_BASE}/articles/new`,
  article: (id: number) => `${ADMIN_BASE}/articles/${id}`,
  resources: `${ADMIN_BASE}/resources`,
} as const;
