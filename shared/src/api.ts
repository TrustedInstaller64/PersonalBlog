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

export type ArticleStatus = "draft" | "published";
export type ResourceStatus = "draft" | "published";

/** 后台看到的文章，比前台多出草稿与更新时间 */
export interface AdminArticleSummary {
  id: number;
  slug: string;
  title: string;
  status: ArticleStatus;
  publishedAt: string | null;
  updatedAt: string;
}

export interface AdminArticleDetail extends AdminArticleSummary {
  summary: string;
  bodyMd: string;
  coverPath: string | null;
  categoryId: number | null;
  tags: string[];
}

export interface ArticlePayload {
  title: string;
  /** 留空则从标题生成 */
  slug?: string;
  summary: string;
  bodyMd: string;
  coverPath: string | null;
  categoryId: number | null;
  status: ArticleStatus;
  tags: string[];
  publishedAt?: string | null;
}

export interface AdminResourceSummary {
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
  status: ResourceStatus;
  publishedAt: string | null;
}

export interface ResourcePayload {
  title: string;
  slug?: string;
  description: string;
  categoryId: number | null;
  version: string | null;
  fileName: string;
}

export interface AssetSummary {
  id: number;
  path: string;
  mimeType: string;
  byteSize: number;
  createdAt: string;
}

export interface UploadedAsset {
  path: string;
  byteSize: number;
  mimeType: string;
}

export interface ListQuery {
  category?: string;
  tag?: string;
  q?: string;
  page?: string;
  pageSize?: string;
}
