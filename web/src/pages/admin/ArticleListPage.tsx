import type { AdminArticleSummary } from "@trustedinstaller/shared";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { StateHint } from "../../components/StateHint/StateHint.tsx";
import { deleteArticle, fetchAdminArticles } from "../../data/adminApi.ts";
import { formatDate } from "../../utils/format.ts";
import { adminPaths } from "./paths.ts";
import styles from "./ArticleListPage.module.css";

export function ArticleListPage() {
  const [articles, setArticles] = useState<AdminArticleSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetchAdminArticles(signal);
      if (signal?.aborted !== true) {
        setArticles(response.items);
        setError(null);
      }
    } catch (caught) {
      if (signal?.aborted !== true) {
        setError(caught instanceof Error ? caught.message : "加载失败");
      }
    } finally {
      if (signal?.aborted !== true) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void reload(controller.signal);
    return () => controller.abort();
  }, [reload]);

  async function remove(article: AdminArticleSummary) {
    if (!window.confirm(`删除《${article.title}》？这个操作不可撤销。`)) {
      return;
    }
    try {
      await deleteArticle(article.id);
      await reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "删除失败");
    }
  }

  if (loading) {
    return <StateHint kind="loading" />;
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.heading}>文章</h1>
        <Link className={styles.primary} to={adminPaths.newArticle}>
          新建文章
        </Link>
      </header>

      {error !== null && <StateHint kind="error" message={error} />}

      {error === null && articles.length === 0 && <StateHint kind="empty" message="还没有文章" />}

      {articles.length > 0 && (
        <ul className={styles.list}>
          {articles.map((article) => (
            <li key={article.id} className={styles.row}>
              <span className={article.status === "published" ? styles.published : styles.draft}>
                {article.status === "published" ? "已发布" : "草稿"}
              </span>

              <Link className={styles.title} to={adminPaths.article(article.id)}>
                {article.title}
              </Link>

              <time className={styles.date}>
                {formatDate(article.publishedAt ?? article.updatedAt)}
              </time>

              <button type="button" className={styles.remove} onClick={() => void remove(article)}>
                删除
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
