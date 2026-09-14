import { Suspense } from "react";
import { Link, useParams } from "react-router";
import { usePageTitle } from "../../app/usePageTitle.ts";
import { StateHint } from "../../components/StateHint/StateHint.tsx";
import { fetchArticle } from "../../data/articleApi.ts";
import { useAsync } from "../../data/useAsync.ts";
import { LazyMarkdownView } from "../../markdown/lazyMarkdownView.ts";
import { formatDate } from "../../utils/format.ts";
import styles from "./ArticlePage.module.css";

export function ArticlePage() {
  const { slug } = useParams<{ slug: string }>();
  const article = useAsync((signal) => fetchArticle(slug ?? "", signal), [slug]);

  usePageTitle(article.data?.title);

  if (article.loading) {
    return <StateHint kind="loading" />;
  }
  if (article.error !== null) {
    return <StateHint kind="error" message={article.error} />;
  }
  if (article.data === null) {
    return <StateHint kind="empty" />;
  }

  const { title, publishedAt, tags, bodyMd } = article.data;

  return (
    <article className={styles.article}>
      <header className={styles.header}>
        <h1 className={styles.title}>{title}</h1>
        <div className={styles.meta}>
          <time className={styles.date} dateTime={publishedAt ?? undefined}>
            {formatDate(publishedAt)}
          </time>
          {tags.length > 0 && (
            <ul className={styles.tags}>
              {tags.map((tag) => (
                <li key={tag} className={styles.tag}>
                  #{tag}
                </li>
              ))}
            </ul>
          )}
        </div>
      </header>

      <Suspense fallback={<StateHint kind="loading" message="正在排版…" />}>
        <LazyMarkdownView source={bodyMd} />
      </Suspense>

      <footer className={styles.footer}>
        <Link className={styles.back} to="/articles">
          返回文章列表
        </Link>
      </footer>
    </article>
  );
}
