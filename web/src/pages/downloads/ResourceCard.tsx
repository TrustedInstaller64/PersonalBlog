import type { ResourceSummary } from "@trustedinstaller/shared";
import { FileIcon } from "../../components/icons.tsx";
import { resourceDownloadUrl } from "../../data/resourceApi.ts";
import { formatBytes, formatDate } from "../../utils/format.ts";
import styles from "./ResourceCard.module.css";

export function ResourceCard({ resource }: { resource: ResourceSummary }) {
  return (
    <li className={styles.card}>
      <span className={styles.icon} aria-hidden="true">
        <FileIcon />
      </span>

      <div className={styles.body}>
        <h2 className={styles.title}>{resource.title}</h2>
        {resource.description !== "" && (
          <p className={styles.description}>{resource.description}</p>
        )}
        <p className={styles.meta}>
          <span>{resource.fileExt.toUpperCase()}</span>
          <span aria-hidden="true">·</span>
          <span>{formatBytes(resource.byteSize)}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={resource.publishedAt ?? undefined}>
            {formatDate(resource.publishedAt)}
          </time>
        </p>
      </div>

      {/* 交给浏览器处理下载：服务端已经带 Content-Disposition，无需前端介入 */}
      <a className={styles.download} href={resourceDownloadUrl(resource.slug)}>
        下载
      </a>
    </li>
  );
}
