import styles from "./ScrollCue.module.css";

/** 首屏底部的滚动提示，纯装饰 */
export function ScrollCue() {
  return (
    <div className={styles.cue} aria-hidden="true">
      <span className={styles.wheel} />
    </div>
  );
}
