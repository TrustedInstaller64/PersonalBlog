import { AppShell } from "../app/AppShell";
import { NotFoundPage } from "../app/NotFoundPage";
import { ArticlesPage } from "../pages/articles/ArticlesPage";
import { HomePage } from "../pages/home/HomePage";
import { SITE_HOSTS } from "./hosts";
import type { SiteDefinition } from "./types";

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
        { path: "*", element: <NotFoundPage /> },
      ],
    },
  ],
};
