import type { ReactNode } from "react";
import styles from "./CatalogLayout.module.css";

interface CatalogLayoutProps {
  sidebar: ReactNode;
  children: ReactNode;
}

/** 文章页与下载页共用的两栏骨架：左边分类，右边列表 */
export function CatalogLayout({ sidebar, children }: CatalogLayoutProps) {
  return (
    <div className={styles.page}>
      <aside className={styles.sidebar}>{sidebar}</aside>
      <div className={styles.main}>{children}</div>
    </div>
  );
}
