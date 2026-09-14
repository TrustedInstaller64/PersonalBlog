import { MarkdownView } from "../../markdown/MarkdownView.tsx";
import { RENDER_FIXTURE } from "./fixture.ts";
import styles from "./RenderLabPage.module.css";

/**
 * 排版自检页。只在开发环境注册路由，用来核对渲染管线；
 * 生产构建里这段代码会被条件分支摇掉。
 */
export function RenderLabPage() {
  return (
    <div className={styles.page}>
      <MarkdownView source={RENDER_FIXTURE} />
    </div>
  );
}
