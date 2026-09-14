import type { AdminResourceSummary, Category, ResourcePayload } from "@trustedinstaller/shared";
import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { StateHint } from "../../components/StateHint/StateHint.tsx";
import {
  createResource,
  deleteResource,
  fetchAdminResources,
  uploadResourceFile,
} from "../../data/adminApi.ts";
import { fetchResourceCategories } from "../../data/resourceApi.ts";
import { formatBytes, formatDate } from "../../utils/format.ts";
import styles from "./ResourceManagerPage.module.css";

interface Draft {
  title: string;
  slug: string;
  description: string;
  version: string;
  categoryId: number | null;
}

const EMPTY: Draft = { title: "", slug: "", description: "", version: "", categoryId: null };

type Stage = "idle" | "creating" | "uploading";

export function ResourceManagerPage() {
  const [resources, setResources] = useState<AdminResourceSummary[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("idle");
  const [percent, setPercent] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetchAdminResources(signal);
      if (signal?.aborted !== true) {
        setResources(response.items);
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
    fetchResourceCategories(controller.signal)
      .then((list) => {
        if (!controller.signal.aborted) {
          setCategories(list);
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [reload]);

  function pickFile(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0] ?? null;
    setFile(picked);
    setDraft((previous) => ({
      ...previous,
      // 文件名是下载时显示给访客的名字，默认沿用上传的文件名
      title: previous.title === "" && picked !== null ? stripExtension(picked.name) : previous.title,
    }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (file === null) {
      setError("请先选择要上传的文件");
      return;
    }

    setError(null);
    setNotice(null);
    setPercent(0);

    try {
      setStage("creating");
      const payload: ResourcePayload = {
        title: draft.title,
        slug: draft.slug.trim() === "" ? undefined : draft.slug.trim(),
        description: draft.description,
        categoryId: draft.categoryId,
        version: draft.version.trim() === "" ? null : draft.version.trim(),
        fileName: file.name,
      };

      const created = await createResource(payload);

      // 文件传完之前资源停在草稿，前台看不到，不会出现空壳条目
      setStage("uploading");
      const uploaded = await uploadResourceFile(created.id, file, (loaded, total) => {
        setPercent(Math.round((loaded / total) * 100));
      });

      setNotice(`已上传 ${formatBytes(uploaded.byteSize)}，前台立即可见。`);
      setDraft(EMPTY);
      setFile(null);
      await reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "上传失败");
      await reload();
    } finally {
      setStage("idle");
    }
  }

  async function remove(resource: AdminResourceSummary) {
    if (!window.confirm(`删除《${resource.title}》及其文件？这个操作不可撤销。`)) {
      return;
    }
    try {
      await deleteResource(resource.id);
      await reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "删除失败");
    }
  }

  const busy = stage !== "idle";

  return (
    <div className={styles.page}>
      <h1 className={styles.heading}>资源</h1>

      <form className={styles.form} onSubmit={submit}>
        <div className={styles.row}>
          <input
            className={styles.input}
            value={draft.title}
            onChange={(event) => setDraft({ ...draft, title: event.target.value })}
            placeholder="标题"
            required
          />
          <input
            className={styles.input}
            value={draft.version}
            onChange={(event) => setDraft({ ...draft, version: event.target.value })}
            placeholder="版本，可留空"
          />
        </div>

        <div className={styles.row}>
          <input
            className={styles.input}
            value={draft.slug}
            onChange={(event) => setDraft({ ...draft, slug: event.target.value })}
            placeholder="地址，留空则从标题生成"
          />
          <select
            className={styles.input}
            value={draft.categoryId ?? ""}
            onChange={(event) =>
              setDraft({
                ...draft,
                categoryId: event.target.value === "" ? null : Number(event.target.value),
              })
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

        <input
          className={styles.input}
          value={draft.description}
          onChange={(event) => setDraft({ ...draft, description: event.target.value })}
          placeholder="描述，会显示在列表里"
        />

        <div className={styles.row}>
          <label className={styles.file}>
            {file === null ? "选择文件" : `${file.name}（${formatBytes(file.size)}）`}
            <input type="file" onChange={pickFile} hidden />
          </label>

          <div className={styles.spacer} />

          <button className={styles.primary} type="submit" disabled={busy}>
            {stage === "creating" ? "正在创建…" : stage === "uploading" ? `上传中 ${percent}%` : "上传并发布"}
          </button>
        </div>

        {busy && stage === "uploading" && (
          <div className={styles.progress} role="progressbar" aria-valuenow={percent}>
            <span style={{ width: `${percent}%` }} />
          </div>
        )}

        {notice !== null && <p className={styles.notice}>{notice}</p>}
        {error !== null && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
      </form>

      {loading && <StateHint kind="loading" />}
      {!loading && resources.length === 0 && <StateHint kind="empty" message="还没有资源" />}

      {resources.length > 0 && (
        <ul className={styles.list}>
          {resources.map((resource) => (
            <li key={resource.id} className={styles.item}>
              <span className={resource.status === "published" ? styles.published : styles.draft}>
                {resource.status === "published" ? "已发布" : "草稿"}
              </span>
              <span className={styles.title}>{resource.title}</span>
              <span className={styles.meta}>
                {resource.fileExt.toUpperCase()} · {formatBytes(resource.byteSize)} · 下载{" "}
                {resource.downloadCount} 次
              </span>
              <time className={styles.date}>{formatDate(resource.publishedAt)}</time>
              <button type="button" className={styles.remove} onClick={() => void remove(resource)}>
                删除
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function stripExtension(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, "");
}
