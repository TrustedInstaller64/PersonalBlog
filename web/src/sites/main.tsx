import type { RouteObject } from "react-router";
import { AppShell } from "../app/AppShell.tsx";
import { NotFoundPage } from "../app/NotFoundPage.tsx";
import { ArticlePage } from "../pages/article/ArticlePage.tsx";
import { ArticlesPage } from "../pages/articles/ArticlesPage.tsx";
import { HomePage } from "../pages/home/HomePage.tsx";
import { SITE_HOSTS } from "./hosts.ts";
import type { SiteDefinition } from "./types.ts";

/**
 * 排版自检页只在开发环境挂上，并且按需加载——正文渲染器连同 KaTeX
 * 是文章详情页才需要的体积，首页不该为它买单。
 */
const renderLabRoutes: RouteObject[] = import.meta.env.DEV
  ? [
      {
        path: "render-lab",
        lazy: async () => {
          const { RenderLabPage } = await import("../pages/renderLab/RenderLabPage.tsx");
          return { Component: RenderLabPage };
        },
      },
    ]
  : [];

export const MAIN_SITE: SiteDefinition = {
  id: "main",
  primaryHost: SITE_HOSTS.main.production,
  hosts: [SITE_HOSTS.main.production, SITE_HOSTS.main.development],
  title: "TrustedInstaller",
  searchPath: "/articles",
  searchPlaceholder: "搜索文章...",
  routes: [
    {
      path: "/",
      element: <AppShell />,
      children: [
        { index: true, element: <HomePage /> },
        { path: "articles", element: <ArticlesPage /> },
        { path: "articles/:slug", element: <ArticlePage /> },
        ...renderLabRoutes,
        { path: "*", element: <NotFoundPage /> },
      ],
    },
  ],
};
