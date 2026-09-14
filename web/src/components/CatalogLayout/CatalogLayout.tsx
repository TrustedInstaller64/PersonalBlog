import type { ReactNode } from "react";
import styles from "./CatalogLayout.module.css";

interface CatalogLayoutProps {
  sidebar: ReactNode;
  children: ReactNode;
}

/**
 * 文章页与下载页共用的骨架：一张白卡片装左右两栏，
 * 左边分类，右边列表。卡片外的浅灰底色由页面背景提供。
 */
export function CatalogLayout({ sidebar, children }: CatalogLayoutProps) {
  return (
    <div className={styles.stage}>
      <div className={styles.panel}>
        <aside className={styles.sidebar}>{sidebar}</aside>
        <div className={styles.main}>{children}</div>
      </div>
    </div>
  );
}
