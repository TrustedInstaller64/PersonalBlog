import { usePageTitle } from "../../app/usePageTitle.ts";
import { CatalogLayout } from "../../components/CatalogLayout/CatalogLayout.tsx";
import { useCatalogQuery } from "../../components/CatalogLayout/useCatalogQuery.ts";
import { Pagination } from "../../components/Pagination/Pagination.tsx";
import { SidebarList } from "../../components/SidebarList/SidebarList.tsx";
import { StateHint } from "../../components/StateHint/StateHint.tsx";
import { fetchResourceCategories, fetchResources } from "../../data/resourceApi.ts";
import { useAsync } from "../../data/useAsync.ts";
import { ResourceCard } from "./ResourceCard.tsx";
import styles from "./DownloadsPage.module.css";

export function DownloadsPage() {
  usePageTitle("下载资源");

  const { category, keyword, page, selectCategory, goToPage, clearKeyword } = useCatalogQuery();

  const categories = useAsync(fetchResourceCategories, []);
  const resources = useAsync(
    (signal) =>
      fetchResources(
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
          title="资源分类"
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

      {resources.loading && <StateHint kind="loading" />}

      {!resources.loading && resources.error !== null && (
        <StateHint kind="error" message={resources.error} />
      )}

      {!resources.loading && resources.error === null && resources.data !== null && (
        <>
          {resources.data.items.length === 0 ? (
            <StateHint kind="empty" message="没有匹配的资源" />
          ) : (
            <>
              <ul className={styles.list}>
                {resources.data.items.map((resource) => (
                  <ResourceCard key={resource.id} resource={resource} />
                ))}
              </ul>
              <Pagination
                page={resources.data.page}
                totalPages={resources.data.totalPages}
                onChange={goToPage}
              />
            </>
          )}
        </>
      )}
    </CatalogLayout>
  );
}
