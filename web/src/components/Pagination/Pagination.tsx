import { ChevronLeftIcon, ChevronRightIcon } from "../icons.tsx";
import styles from "./Pagination.module.css";

interface PaginationProps {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}

export function Pagination({ page, totalPages, onChange }: PaginationProps) {
  if (totalPages <= 1) {
    return null;
  }

  return (
    <nav className={styles.pagination} aria-label="分页">
      <button
        type="button"
        className={styles.step}
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        aria-label="上一页"
      >
        <ChevronLeftIcon className={styles.stepIcon} />
      </button>

      {pageSlots(page, totalPages).map((slot, index) =>
        slot === null ? (
          <span key={`gap-${index}`} className={styles.gap}>
            …
          </span>
        ) : (
          <button
            key={slot}
            type="button"
            className={slot === page ? `${styles.page} ${styles.current}` : styles.page}
            onClick={() => onChange(slot)}
            aria-current={slot === page ? "page" : undefined}
          >
            {slot}
          </button>
        ),
      )}

      <button
        type="button"
        className={styles.step}
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages}
        aria-label="下一页"
      >
        <ChevronRightIcon className={styles.stepIcon} />
      </button>
    </nav>
  );
}

/**
 * 页码列表，null 表示省略号。页数不多时全部列出，
 * 多起来只保留当前页附近与首尾，避免控件被撑成一条长龙。
 */
function pageSlots(page: number, totalPages: number): (number | null)[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const slots: (number | null)[] = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(totalPages - 1, page + 1);

  if (start > 2) {
    slots.push(null);
  }
  for (let current = start; current <= end; current += 1) {
    slots.push(current);
  }
  if (end < totalPages - 1) {
    slots.push(null);
  }

  slots.push(totalPages);
  return slots;
}
