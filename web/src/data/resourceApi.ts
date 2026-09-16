import type { Category, ResourcePage } from "@trustedinstaller/shared";
import { getJson, toQueryString } from "./http.ts";

export type ResourceQuery = {
  category?: string;
  q?: string;
  page?: string;
};

export function fetchResources(query: ResourceQuery, signal?: AbortSignal): Promise<ResourcePage> {
  return getJson<ResourcePage>(`/api/resources${toQueryString(query)}`, signal);
}

export function fetchResourceCategories(signal?: AbortSignal): Promise<Category[]> {
  return getJson<Category[]>("/api/resource-categories", signal);
}

export function resourceDownloadUrl(slug: string): string {
  return `/api/resources/${encodeURIComponent(slug)}/download`;
}
