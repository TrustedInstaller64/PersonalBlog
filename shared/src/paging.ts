export const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 50;

/**
 * 页码上限。
 *
 * 没有它的时候，一个查询串就能让接口回 500：page 传 1e20 这类超大值，
 * offset 会算到 1e21，**超出 SQLite 能表示的整数范围（9.2×10¹⁸）**，
 * 绑参直接报错。十万页远超任何真实内容量，越界就按第一页处理。
 */
export const MAX_PAGE = 100_000;

export interface PageRequest {
  page: number;
  pageSize: number;
  offset: number;
}

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

/**
 * 把查询串里的分页参数收敛成合法值。前后端共用这一份，
 * 避免前端算出第 3 页、后端却按第 1 页返回这类边界分歧。
 */
export function resolvePaging(rawPage?: string, rawPageSize?: string): PageRequest {
  const page = Math.min(MAX_PAGE, Math.max(1, toInteger(rawPage, 1)));
  const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, toInteger(rawPageSize, DEFAULT_PAGE_SIZE)));
  return { page, pageSize, offset: (page - 1) * pageSize };
}

export function buildPage<T>(items: T[], total: number, request: PageRequest): Page<T> {
  return {
    items,
    page: request.page,
    pageSize: request.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / request.pageSize)),
  };
}

function toInteger(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === "") {
    return fallback;
  }
  const parsed = Number.parseInt(raw, 10);
  // 用 isSafeInteger 而不是 isFinite：后者放行 1e20 这类值，
  // 它乘上 pageSize 后就越出 SQLite 的整数范围了
  return Number.isSafeInteger(parsed) ? parsed : fallback;
}
