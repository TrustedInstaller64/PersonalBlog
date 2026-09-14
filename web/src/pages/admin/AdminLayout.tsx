import { NavLink, Outlet } from "react-router";
import { useSession } from "../../app/SessionContext.tsx";
import { usePageTitle } from "../../app/usePageTitle.ts";
import { StateHint } from "../../components/StateHint/StateHint.tsx";
import { LoginPage } from "./LoginPage.tsx";
import { adminPaths } from "./paths.ts";
import styles from "./AdminLayout.module.css";

/**
 * 后台不套站点的顶栏与页脚，自成一套布局。
 * 登录判断在这里做一次，下面的页面就不必各自重复。
 */
export function AdminLayout() {
  usePageTitle("管理后台");
  const { session, loading, signIn, signOut } = useSession();

  if (loading) {
    return <StateHint kind="loading" />;
  }

  if (session === null) {
    return <LoginPage onSignIn={signIn} />;
  }

  return (
    <div className={styles.layout}>
      <header className={styles.bar}>
        <nav className={styles.tabs}>
          <AdminTab to={adminPaths.articles} label="文章" />
          <AdminTab to={adminPaths.resources} label="资源" />
        </nav>
        <div className={styles.account}>
          <span className={styles.username}>{session.username}</span>
          <button type="button" className={styles.signOut} onClick={() => void signOut()}>
            退出
          </button>
        </div>
      </header>

      <main className={styles.body}>
        <Outlet />
      </main>
    </div>
  );
}

function AdminTab({ to, label }: { to: string; label: string }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) => (isActive ? `${styles.tab} ${styles.active}` : styles.tab)}
    >
      {label}
    </NavLink>
  );
}
