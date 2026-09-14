import { createContext, useContext, type ReactNode } from "react";
import type { SiteDefinition } from "../sites/types.ts";

const SiteContext = createContext<SiteDefinition | null>(null);

export function SiteProvider({
  site,
  children,
}: {
  site: SiteDefinition;
  children: ReactNode;
}) {
  return <SiteContext value={site}>{children}</SiteContext>;
}

/** 取当前站点。用于导航高亮、搜索跳转、页脚标题等需要区分站点的位置。 */
export function useSite(): SiteDefinition {
  const site = useContext(SiteContext);
  if (site === null) {
    throw new Error("useSite 只能在 SiteProvider 内部使用");
  }
  return site;
}
