export const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 50;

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
  const page = Math.max(1, toInteger(rawPage, 1));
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
  return Number.isFinite(parsed) ? parsed : fallback;
}
