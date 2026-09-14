import { Outlet } from "react-router";
import { Footer } from "../components/Footer/Footer.tsx";
import { TopBar } from "../components/TopBar/TopBar.tsx";
import styles from "./AppShell.module.css";

/** 顶栏 + 内容区 + 页脚的框架，两个站点共用 */
export function AppShell() {
  return (
    <div className={styles.shell}>
      <TopBar />
      <main className={styles.content}>
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
