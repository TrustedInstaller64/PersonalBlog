import { SITE_HOSTS } from "./hosts.ts";
import type { SiteId } from "./types.ts";

export const GITHUB_URL = "https://github.com/TrustedInstaller64";

export interface NavEntry {
  label: string;
  site: SiteId;
  /** 路径以目标站点的根为基准 */
  path: string;
}

/**
 * 顶级导航是三站共享的同一组条目，站点只声明自己落在哪一项上。
 * 每加一个站点无需重述导航，也就不会出现各站导航不一致的情况。
 */
export const PRIMARY_NAV: readonly NavEntry[] = [
  { label: "首页", site: "main", path: "/" },
  { label: "文章", site: "main", path: "/articles" },
  { label: "下载资源", site: "downloads", path: "/" },
];

/** 当前环境下某站点的主机名（含开发期端口） */
export function currentHostOf(site: SiteId): string {
  const hosts = SITE_HOSTS[site];
  if (!import.meta.env.DEV) {
    return hosts.production;
  }
  const { port } = window.location;
  return port ? `${hosts.development}:${port}` : hosts.development;
}

/** 跨站地址。另一个站点是独立 origin，只能整页跳转，不能用客户端路由。 */
export function crossSiteUrl(site: SiteId, path: string): string {
  return `${window.location.protocol}//${currentHostOf(site)}${path}`;
}
