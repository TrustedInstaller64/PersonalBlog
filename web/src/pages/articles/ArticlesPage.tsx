import type { Category } from "@trustedinstaller/shared";
import { useSearchParams } from "react-router";
import { usePageTitle } from "../../app/usePageTitle.ts";
import { CatalogLayout } from "../../components/CatalogLayout/CatalogLayout.tsx";
import { Pagination } from "../../components/Pagination/Pagination.tsx";
import { SidebarList } from "../../components/SidebarList/SidebarList.tsx";
import { StateHint } from "../../components/StateHint/StateHint.tsx";
import { fetchArticleCategories, fetchArticles } from "../../data/articleApi.ts";
import { useAsync } from "../../data/useAsync.ts";
import { ArticleCard } from "./ArticleCard.tsx";
import styles from "./ArticlesPage.module.css";

export function ArticlesPage() {
  usePageTitle("文章");

  const [searchParams, setSearchParams] = useSearchParams();
  const category = searchParams.get("category");
  const keyword = searchParams.get("q");
  const page = readPage(searchParams);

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

  function selectCategory(slug: string | null) {
    const next = new URLSearchParams(searchParams);
    if (slug === null) {
      next.delete("category");
    } else {
      next.set("category", slug);
    }
    // 换了分类还停在第 3 页会看到空白，回到第一页
    next.delete("page");
    setSearchParams(next);
  }

  function goToPage(target: number) {
    const next = new URLSearchParams(searchParams);
    if (target <= 1) {
      next.delete("page");
    } else {
      next.set("page", String(target));
    }
    setSearchParams(next);
  }

  function clearKeyword() {
    const next = new URLSearchParams(searchParams);
    next.delete("q");
    next.delete("page");
    setSearchParams(next);
  }

  return (
    <CatalogLayout
      sidebar={
        <SidebarList
          title="分类"
          categories={categories.data ?? []}
          totalCount={sumCounts(categories.data)}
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

function readPage(params: URLSearchParams): number {
  const parsed = Number.parseInt(params.get("page") ?? "1", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function sumCounts(categories: Category[] | null): number {
  return categories === null ? 0 : categories.reduce((total, item) => total + item.count, 0);
}
