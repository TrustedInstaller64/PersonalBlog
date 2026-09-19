import type { ArticlePayload, ArticleStatus, Category } from "@trustedinstaller/shared";
import { Suspense, useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { useNavigate, useParams } from "react-router";
import { StateHint } from "../../components/StateHint/StateHint.tsx";
import { createArticle, fetchAdminArticle, updateArticle, uploadImage } from "../../data/adminApi.ts";
import { fetchArticleCategories } from "../../data/articleApi.ts";
import { LazyMarkdownView } from "../../markdown/lazyMarkdownView.ts";
import { adminPaths } from "./paths.ts";
import styles from "./ArticleEditorPage.module.css";

interface Draft {
  title: string;
  slug: string;
  summary: string;
  bodyMd: string;
  categoryId: number | null;
  tags: string;
  status: ArticleStatus;
}

const EMPTY: Draft = {
  title: "",
  slug: "",
  summary: "",
  bodyMd: "",
  categoryId: null,
  tags: "",
  status: "draft",
};

export function ArticleEditorPage() {
  const params = useParams<{ id: string }>();
  const navigate = useNavigate();
  const articleId = params.id === undefined ? null : Number.parseInt(params.id, 10);

  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(articleId !== null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchArticleCategories(controller.signal)
      .then((list) => {
        if (!controller.signal.aborted) {
          setCategories(list);
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (articleId === null || !Number.isFinite(articleId)) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    fetchAdminArticle(articleId, controller.signal)
      .then((article) => {
        if (controller.signal.aborted) {
          return;
        }
        setDraft({
          title: article.title,
          slug: article.slug,
          summary: article.summary,
          bodyMd: article.bodyMd,
          categoryId: article.categoryId,
          tags: article.tags.join(", "),
          status: article.status,
        });
      })
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) {
          setError(caught instanceof Error ? caught.message : "加载失败");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [articleId]);

  const update = useCallback(<K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((previous) => ({ ...previous, [key]: value }));
    setNotice(null);
  }, []);

  async function save(status: ArticleStatus) {
    setBusy(true);
    setError(null);
    setNotice(null);

    const payload: ArticlePayload = {
      title: draft.title,
      slug: draft.slug.trim() === "" ? undefined : draft.slug.trim(),
      summary: draft.summary,
      bodyMd: draft.bodyMd,
      coverPath: null,
      categoryId: draft.categoryId,
      status,
      tags: draft.tags
        .split(/[,，]/)
        .map((tag) => tag.trim())
        .filter((tag) => tag !== ""),
    };

    try {
      const saved =
        articleId === null
          ? await createArticle(payload)
          : await updateArticle(articleId, payload);

      // 发布即收工，回列表。留在编辑页会让人不确定到底发出去没有——
      // 列表里那篇带着「已发布」标记就是回执。
      //
      // replace 而不是 push：发布后按返回键不该退回到那张已经提交过的表单。
      if (status === "published") {
        navigate(adminPaths.articles, { replace: true });
        return;
      }

      // 存草稿是「还没写完」，留在原地，只给个提示
      setDraft((previous) => ({ ...previous, slug: saved.slug, status }));
      setNotice("已存为草稿。");

      if (articleId === null) {
        // 新建成功后转到编辑地址，再点保存就是更新而不是又建一篇
        navigate(adminPaths.article(saved.id), { replace: true });
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "保存失败");
    } finally {
      setBusy(false);
    }
  }

  async function insertImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file === undefined) {
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const asset = await uploadImage(file);
      const textarea = bodyRef.current;
      const snippet = `![](${asset.path})`;
      if (textarea === null) {
        update("bodyMd", `${draft.bodyMd}\n${snippet}\n`);
      } else {
        const start = textarea.selectionStart;
        const next = `${draft.bodyMd.slice(0, start)}${snippet}${draft.bodyMd.slice(textarea.selectionEnd)}`;
        update("bodyMd", next);
      }
      setNotice("图片已插入。");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "图片上传失败");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <StateHint kind="loading" />;
  }

  return (
    <div className={styles.page}>
      <div className={styles.form}>
        <input
          className={styles.titleInput}
          value={draft.title}
          onChange={(event) => update("title", event.target.value)}
          placeholder="标题"
        />

        <div className={styles.row}>
          <input
            className={styles.input}
            value={draft.slug}
            onChange={(event) => update("slug", event.target.value)}
            placeholder="地址，留空则从标题生成"
          />
          <select
            className={styles.input}
            value={draft.categoryId ?? ""}
            onChange={(event) =>
              update("categoryId", event.target.value === "" ? null : Number(event.target.value))
            }
          >
            <option value="">未分类</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.row}>
          <input
            className={styles.input}
            value={draft.tags}
            onChange={(event) => update("tags", event.target.value)}
            placeholder="标签，用逗号分隔"
          />
          <span className={styles.statusHint}>
            当前状态：{draft.status === "published" ? "已发布" : "草稿"}
          </span>
        </div>

        <input
          className={styles.input}
          value={draft.summary}
          onChange={(event) => update("summary", event.target.value)}
          placeholder="摘要，会显示在列表里"
        />
      </div>

      <div className={styles.split}>
        <textarea
          ref={bodyRef}
          className={styles.editor}
          value={draft.bodyMd}
          onChange={(event) => update("bodyMd", event.target.value)}
          placeholder="正文，支持 Markdown 与 LaTeX 公式"
          spellCheck={false}
        />
        <div className={styles.preview}>
          <Suspense fallback={<StateHint kind="loading" message="正在排版…" />}>
            <LazyMarkdownView source={draft.bodyMd} />
          </Suspense>
        </div>
      </div>

      <div className={styles.actions}>
        <label className={styles.upload}>
          插入图片
          <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={insertImage} hidden />
        </label>

        <div className={styles.spacer} />

        {notice !== null && <span className={styles.notice}>{notice}</span>}
        {error !== null && (
          <span className={styles.error} role="alert">
            {error}
          </span>
        )}

        <button
          type="button"
          className={styles.secondary}
          onClick={() => void save("draft")}
          disabled={busy}
        >
          存为草稿
        </button>
        <button
          type="button"
          className={styles.primary}
          onClick={() => void save("published")}
          disabled={busy}
        >
          {busy ? "处理中…" : "发布"}
        </button>
      </div>
    </div>
  );
}
