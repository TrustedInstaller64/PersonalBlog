import type { ArticleSummary } from "@trustedinstaller/shared";
import { Link } from "react-router";
import { formatDate } from "../../utils/format.ts";
import styles from "./ArticleCard.module.css";

export function ArticleCard({ article }: { article: ArticleSummary }) {
  return (
    <li className={styles.card}>
      <Link className={styles.title} to={`/articles/${encodeURIComponent(article.slug)}`}>
        {article.title}
      </Link>

      {article.summary !== "" && <p className={styles.summary}>{article.summary}</p>}

      <div className={styles.meta}>
        <ul className={styles.tags}>
          {article.tags.map((tag) => (
            <li key={tag} className={styles.tag}>
              #{tag}
            </li>
          ))}
        </ul>
        <time className={styles.date} dateTime={article.publishedAt ?? undefined}>
          {formatDate(article.publishedAt)}
        </time>
      </div>
    </li>
  );
}
