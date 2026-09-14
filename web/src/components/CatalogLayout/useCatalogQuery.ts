import { useSearchParams } from "react-router";

export interface CatalogQuery {
  /** null 表示未筛选 */
  category: string | null;
  keyword: string | null;
  page: number;
  selectCategory: (slug: string | null) => void;
  goToPage: (page: number) => void;
  clearKeyword: () => void;
}

/**
 * 列表页的分类、关键词与页码都写在查询串上，刷新与前进后退不会丢状态，
 * 也让顶栏搜索框能直接带着 q 落到列表页。
 */
export function useCatalogQuery(): CatalogQuery {
  const [searchParams, setSearchParams] = useSearchParams();

  const category = searchParams.get("category");
  const keyword = searchParams.get("q");
  const page = readPage(searchParams);

  /** 把改动落到查询串上，第一页与空值不写进去，保持地址干净 */
  function commit(changes: { category?: string | null; q?: string | null; page?: number }) {
    const next = new URLSearchParams(searchParams);

    if (changes.category !== undefined) {
      apply(next, "category", changes.category);
    }
    if (changes.q !== undefined) {
      apply(next, "q", changes.q);
    }
    if (changes.page !== undefined) {
      if (changes.page <= 1) {
        next.delete("page");
      } else {
        next.set("page", String(changes.page));
      }
    }

    setSearchParams(next);
  }

  return {
    category,
    keyword,
    page,
    selectCategory: (slug) => {
      // 换了筛选条件还停在第 3 页会看到空白，回到第一页
      commit({ category: slug, page: 1 });
    },
    goToPage: (target) => commit({ page: target }),
    clearKeyword: () => commit({ q: null, page: 1 }),
  };
}

function apply(params: URLSearchParams, key: string, value: string | null): void {
  if (value === null || value === "") {
    params.delete(key);
  } else {
    params.set(key, value);
  }
}

function readPage(params: URLSearchParams): number {
  const parsed = Number.parseInt(params.get("page") ?? "1", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}
