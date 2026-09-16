import type { ArticleDetail, ArticlePage, Category } from "@trustedinstaller/shared";
import { getJson, toQueryString } from "./http.ts";

// 用具名类型而不是 interface：interface 没有隐式索引签名，
// 传不给 toQueryString 需要的字符串字典
export type ArticleQuery = {
  category?: string;
  tag?: string;
  q?: string;
  page?: string;
};

export function fetchArticles(query: ArticleQuery, signal?: AbortSignal): Promise<ArticlePage> {
  return getJson<ArticlePage>(`/api/articles${toQueryString(query)}`, signal);
}

export function fetchArticle(slug: string, signal?: AbortSignal): Promise<ArticleDetail> {
  return getJson<ArticleDetail>(`/api/articles/${encodeURIComponent(slug)}`, signal);
}

export function fetchArticleCategories(signal?: AbortSignal): Promise<Category[]> {
  return getJson<Category[]>("/api/article-categories", signal);
}
