import { useEffect } from "react";
import { useSite } from "./SiteContext.tsx";

/** 路由切换不会自动改标签页标题，各页面挂上自己的名字 */
export function usePageTitle(pageTitle?: string): void {
  const site = useSite();

  useEffect(() => {
    document.title = pageTitle === undefined ? site.title : `${pageTitle} · ${site.title}`;
  }, [pageTitle, site.title]);
}
