import { AppShell } from "../app/AppShell.tsx";
import { NotFoundPage } from "../app/NotFoundPage.tsx";
import { DownloadsPage } from "../pages/downloads/DownloadsPage.tsx";
import { SITE_HOSTS } from "./hosts.ts";
import type { SiteDefinition } from "./types.ts";

/**
 * 下载站是独立域名，根路径直接渲染资源列表，不做任何跳转。
 * 这与主站的文章页用路径区分（/articles）是两回事。
 */
export const DOWNLOADS_SITE: SiteDefinition = {
  id: "downloads",
  primaryHost: SITE_HOSTS.downloads.production,
  hosts: [SITE_HOSTS.downloads.production, SITE_HOSTS.downloads.development],
  title: "下载资源 · TrustedInstaller",
  searchPath: "/",
  searchPlaceholder: "搜索资源...",
  routes: [
    {
      path: "/",
      element: <AppShell />,
      children: [{ index: true, element: <DownloadsPage /> }, { path: "*", element: <NotFoundPage /> }],
    },
  ],
};
