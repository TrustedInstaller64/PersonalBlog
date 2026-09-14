import { Link } from "react-router";
import styles from "./NotFoundPage.module.css";

export function NotFoundPage() {
  return (
    <section className={styles.page}>
      <p className={styles.code}>404</p>
      <h1 className={styles.title}>这里什么都没有</h1>
      <p className={styles.hint}>你要找的页面可能已经被移走或者从未存在过。</p>
      <Link className={styles.back} to="/">
        返回首页
      </Link>
    </section>
  );
}
