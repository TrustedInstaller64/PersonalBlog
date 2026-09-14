import type { Page } from "./paging.ts";

export type CategoryScope = "article" | "resource";

export interface Category {
  id: number;
  slug: string;
  name: string;
  /** 该分类下已发布的条目数 */
  count: number;
}

export interface ArticleSummary {
  id: number;
  slug: string;
  title: string;
  summary: string;
  categoryId: number | null;
  tags: string[];
  publishedAt: string | null;
}

export interface ArticleDetail extends ArticleSummary {
  bodyMd: string;
  coverPath: string | null;
  updatedAt: string;
}

export interface ResourceSummary {
  id: number;
  slug: string;
  title: string;
  description: string;
  categoryId: number | null;
  version: string | null;
  fileName: string;
  fileExt: string;
  byteSize: number;
  downloadCount: number;
  publishedAt: string | null;
}

export interface SessionInfo {
  username: string;
  csrfToken: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
  };
}

export type ArticlePage = Page<ArticleSummary>;
export type ResourcePage = Page<ResourceSummary>;

export interface ListQuery {
  category?: string;
  tag?: string;
  q?: string;
  page?: string;
  pageSize?: string;
}
