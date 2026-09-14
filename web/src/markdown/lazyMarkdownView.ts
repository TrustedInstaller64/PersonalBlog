import { lazy } from "react";

/**
 * 正文渲染器连同 KaTeX 与代码高亮是整站最重的一块。
 * 详情页与后台预览都从这里按需加载，首页和列表页不必为它买单。
 */
export const LazyMarkdownView = lazy(async () => {
  const module = await import("./MarkdownView.tsx");
  return { default: module.MarkdownView };
});
