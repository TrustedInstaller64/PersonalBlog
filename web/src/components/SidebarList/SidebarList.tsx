import type { Category } from "@trustedinstaller/shared";
import styles from "./SidebarList.module.css";

interface SidebarListProps {
  title: string;
  categories: Category[];
  /** null 表示当前选中「全部」 */
  activeSlug: string | null;
  onSelect: (slug: string | null) => void;
}

/** 文章页与下载页的分类栏结构一致，只是数据来源不同 */
export function SidebarList({ title, categories, activeSlug, onSelect }: SidebarListProps) {
  // 各分类计数之和就是「全部」——一条内容只归属一个分类，不会重复计入
  const totalCount = categories.reduce((total, item) => total + item.count, 0);
  return (
    <nav className={styles.panel} aria-label={title}>
      <h2 className={styles.title}>{title}</h2>
      <ul className={styles.list}>
        <li>
          <SidebarItem
            name="全部"
            count={totalCount}
            active={activeSlug === null}
            onSelect={() => onSelect(null)}
          />
        </li>
        {categories.map((category) => (
          <li key={category.id}>
            <SidebarItem
              name={category.name}
              count={category.count}
              active={activeSlug === category.slug}
              onSelect={() => onSelect(category.slug)}
            />
          </li>
        ))}
      </ul>
    </nav>
  );
}

function SidebarItem({
  name,
  count,
  active,
  onSelect,
}: {
  name: string;
  count: number;
  active: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      className={active ? `${styles.item} ${styles.active}` : styles.item}
      onClick={onSelect}
      aria-current={active ? "true" : undefined}
    >
      <span className={styles.name}>{name}</span>
      <span className={styles.count}>{count}</span>
    </button>
  );
}
