import { Navigate, type RouteObject } from "react-router";
import { AppShell } from "../app/AppShell.tsx";
import { NotFoundPage } from "../app/NotFoundPage.tsx";
import { StateHint } from "../components/StateHint/StateHint.tsx";
import { ArticlePage } from "../pages/article/ArticlePage.tsx";
import { ArticlesPage } from "../pages/articles/ArticlesPage.tsx";
import { ADMIN_BASE } from "../pages/admin/paths.ts";
import { HomePage } from "../pages/home/HomePage.tsx";
import { SITE_HOSTS } from "./hosts.ts";
import type { SiteDefinition } from "./types.ts";

/** 直接落在懒加载路由上时先给个提示，免得空白一瞬 */
function Loading() {
  return <StateHint kind="loading" />;
}

/**
 * 排版自检页只在开发环境挂上，并且按需加载——正文渲染器连同 KaTeX
 * 是文章详情页才需要的体积，首页不该为它买单。
 */
const renderLabRoutes: RouteObject[] = import.meta.env.DEV
  ? [
      {
        path: "render-lab",
        HydrateFallback: Loading,
        lazy: async () => {
          const { RenderLabPage } = await import("../pages/renderLab/RenderLabPage.tsx");
          return { Component: RenderLabPage };
        },
      },
    ]
  : [];

/**
 * 后台自成一套布局，不套站点的顶栏与页脚；各页同样按需加载，
 * 访客浏览前台时不会下载到一行后台代码。
 */
const adminRoutes: RouteObject[] = [
  {
    path: ADMIN_BASE,
    HydrateFallback: Loading,
    lazy: async () => {
      const { AdminLayout } = await import("../pages/admin/AdminLayout.tsx");
      return { Component: AdminLayout };
    },
    children: [
      { index: true, element: <Navigate to="articles" replace /> },
      {
        path: "articles",
        lazy: async () => {
          const { ArticleListPage } = await import("../pages/admin/ArticleListPage.tsx");
          return { Component: ArticleListPage };
        },
      },
      {
        path: "articles/new",
        lazy: async () => {
          const { ArticleEditorPage } = await import("../pages/admin/ArticleEditorPage.tsx");
          return { Component: ArticleEditorPage };
        },
      },
      {
        path: "articles/:id",
        lazy: async () => {
          const { ArticleEditorPage } = await import("../pages/admin/ArticleEditorPage.tsx");
          return { Component: ArticleEditorPage };
        },
      },
      {
        path: "resources",
        lazy: async () => {
          const { ResourceManagerPage } = await import("../pages/admin/ResourceManagerPage.tsx");
          return { Component: ResourceManagerPage };
        },
      },
    ],
  },
];

/**
 * /admin 是诱饵，不是后台。真后台在 ADMIN_BASE 下，两者互不相干。
 *
 * 页面上与真登录页完全一致，区别只在提交去的接口——那个接口只记录来访者，
 * 永远不放行。放在主站路由里，它才会对随便翻目录的人可见。
 */
const decoyRoutes: RouteObject[] = [
  {
    path: "admin",
    HydrateFallback: Loading,
    lazy: async () => {
      const { DecoyLoginPage } = await import("../pages/honeypot/DecoyLoginPage.tsx");
      return { Component: DecoyLoginPage };
    },
  },
];

export const MAIN_SITE: SiteDefinition = {
  id: "main",
  primaryHost: SITE_HOSTS.main.production,
  hosts: [SITE_HOSTS.main.production, SITE_HOSTS.main.development],
  title: "TrustedInstaller",
  searchPath: "/articles",
  searchPlaceholder: "搜索文章...",
  routes: [
    {
      element: <AppShell />,
      children: [
        { path: "/", element: <HomePage /> },
        { path: "articles", element: <ArticlesPage /> },
        { path: "articles/:slug", element: <ArticlePage /> },
        ...renderLabRoutes,
        { path: "*", element: <NotFoundPage /> },
      ],
    },
    ...adminRoutes,
    ...decoyRoutes,
  ],
};
