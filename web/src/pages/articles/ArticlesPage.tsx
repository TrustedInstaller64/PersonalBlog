import { usePageTitle } from "../../app/usePageTitle.ts";
import { CatalogLayout } from "../../components/CatalogLayout/CatalogLayout.tsx";
import { useCatalogQuery } from "../../components/CatalogLayout/useCatalogQuery.ts";
import { Pagination } from "../../components/Pagination/Pagination.tsx";
import { SidebarList } from "../../components/SidebarList/SidebarList.tsx";
import { StateHint } from "../../components/StateHint/StateHint.tsx";
import { fetchArticleCategories, fetchArticles } from "../../data/articleApi.ts";
import { useAsync } from "../../data/useAsync.ts";
import { ArticleCard } from "./ArticleCard.tsx";
import styles from "./ArticlesPage.module.css";

export function ArticlesPage() {
  usePageTitle("文章");

  const { category, keyword, page, selectCategory, goToPage, clearKeyword } = useCatalogQuery();

  const categories = useAsync(fetchArticleCategories, []);
  const articles = useAsync(
    (signal) =>
      fetchArticles(
        {
          category: category ?? undefined,
          q: keyword ?? undefined,
          page: page === 1 ? undefined : String(page),
        },
        signal,
      ),
    [category, keyword, page],
  );

  return (
    <CatalogLayout
      sidebar={
        <SidebarList
          title="分类"
          categories={categories.data ?? []}
          activeSlug={category}
          onSelect={selectCategory}
        />
      }
    >
      {keyword !== null && keyword !== "" && (
        <p className={styles.keyword}>
          <span>搜索「{keyword}」</span>
          <button type="button" className={styles.clear} onClick={clearKeyword}>
            清除
          </button>
        </p>
      )}

      {articles.loading && <StateHint kind="loading" />}

      {!articles.loading && articles.error !== null && (
        <StateHint kind="error" message={articles.error} />
      )}

      {!articles.loading && articles.error === null && articles.data !== null && (
        <>
          {articles.data.items.length === 0 ? (
            <StateHint kind="empty" message="没有匹配的文章" />
          ) : (
            <>
              <ul className={styles.list}>
                {articles.data.items.map((article) => (
                  <ArticleCard key={article.id} article={article} />
                ))}
              </ul>
              <Pagination
                page={articles.data.page}
                totalPages={articles.data.totalPages}
                onChange={goToPage}
              />
            </>
          )}
        </>
      )}
    </CatalogLayout>
  );
}
