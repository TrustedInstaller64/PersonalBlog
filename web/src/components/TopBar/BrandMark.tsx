import styles from "./BrandMark.module.css";

interface BrandMarkProps {
  /** compact 用于顶栏，display 用于首页右侧的展示字 */
  size?: "compact" | "display";
}

/** 字标中间那道斜杠是品牌标记的一部分，不作为文字朗读 */
export function BrandMark({ size = "compact" }: BrandMarkProps) {
  return (
    <span className={`${styles.brand} ${styles[size]}`}>
      Trusted
      <span className={styles.slash} aria-hidden="true" />
      Installer
    </span>
  );
}
