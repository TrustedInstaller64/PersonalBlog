import { BRAND_MARK_PATH, BRAND_MARK_VIEW_BOX } from "./brandMark.ts";
import styles from "./BrandMark.module.css";

/**
 * 字标是矢量轮廓，不是文字。轮廓里已经含那道斜杠，不需要额外的装饰元素，
 * 因此改用 role="img" 配 aria-label 把名字补给读屏，免得逐字母朗读。
 */
export function BrandMark() {
  return (
    <svg
      className={styles.brand}
      viewBox={BRAND_MARK_VIEW_BOX}
      role="img"
      aria-label="TrustedInstaller"
    >
      <path d={BRAND_MARK_PATH} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}
