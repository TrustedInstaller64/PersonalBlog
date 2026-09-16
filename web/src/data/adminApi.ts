import type {
  AdminArticleDetail,
  AdminArticleSummary,
  AdminResourceSummary,
  ArticlePayload,
  AssetSummary,
  ResourcePayload,
  UploadedAsset,
} from "@trustedinstaller/shared";
import { getJson, sendBytes, sendForm, sendJson } from "./http.ts";

interface ItemsResponse<T> {
  items: T[];
}

interface IdResponse {
  id: number;
  slug: string;
}

export function fetchAdminArticles(signal?: AbortSignal): Promise<ItemsResponse<AdminArticleSummary>> {
  return getJson<ItemsResponse<AdminArticleSummary>>("/api/admin/articles", signal);
}

export function fetchAdminArticle(id: number, signal?: AbortSignal): Promise<AdminArticleDetail> {
  return getJson<AdminArticleDetail>(`/api/admin/articles/${id}`, signal);
}

export function createArticle(payload: ArticlePayload): Promise<IdResponse> {
  return sendJson<IdResponse>("POST", "/api/admin/articles", payload);
}

export function updateArticle(id: number, payload: ArticlePayload): Promise<IdResponse> {
  return sendJson<IdResponse>("PUT", `/api/admin/articles/${id}`, payload);
}

export function deleteArticle(id: number): Promise<{ ok: boolean }> {
  return sendJson<{ ok: boolean }>("DELETE", `/api/admin/articles/${id}`);
}

export function fetchAdminResources(
  signal?: AbortSignal,
): Promise<ItemsResponse<AdminResourceSummary>> {
  return getJson<ItemsResponse<AdminResourceSummary>>("/api/admin/resources", signal);
}

export function createResource(payload: ResourcePayload): Promise<IdResponse> {
  return sendJson<IdResponse>("POST", "/api/admin/resources", payload);
}

export function updateResource(id: number, payload: ResourcePayload): Promise<IdResponse> {
  return sendJson<IdResponse>("PUT", `/api/admin/resources/${id}`, payload);
}

export function deleteResource(id: number): Promise<{ ok: boolean }> {
  return sendJson<{ ok: boolean }>("DELETE", `/api/admin/resources/${id}`);
}

export function uploadResourceFile(
  id: number,
  file: File,
  onProgress?: (loaded: number, total: number) => void,
): Promise<{ id: number; byteSize: number }> {
  return sendBytes<{ id: number; byteSize: number }>(
    `/api/admin/resources/${id}/file`,
    file,
    onProgress,
  );
}

export function fetchAssets(signal?: AbortSignal): Promise<ItemsResponse<AssetSummary>> {
  return getJson<ItemsResponse<AssetSummary>>("/api/admin/assets", signal);
}

export function uploadImage(file: File): Promise<UploadedAsset> {
  const form = new FormData();
  form.set("file", file);
  return sendForm<UploadedAsset>("/api/admin/assets", form);
}
