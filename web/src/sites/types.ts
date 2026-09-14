import type { RouteObject } from "react-router";

export const SITE_IDS = ["main", "downloads"] as const;

export type SiteId = (typeof SITE_IDS)[number];

export interface SiteDefinition {
  id: SiteId;
  /** 规范主机名，用于拼跨站绝对地址 */
  primaryHost: string;
  /** 所有能命中本站的主机名，含开发期使用的名字 */
  hosts: readonly string[];
  /** 浏览器标签页标题 */
  title: string;
  /** 顶栏搜索提交后落到的路径 */
  searchPath: string;
  searchPlaceholder: string;
  routes: RouteObject[];
}
