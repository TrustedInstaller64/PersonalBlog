import { NavLink, useLocation } from "react-router";
import { useSite } from "../../app/SiteContext.tsx";
import { PRIMARY_NAV, crossSiteUrl } from "../../sites/nav.ts";
import styles from "./NavLinks.module.css";

export function NavLinks() {
  const site = useSite();
  const { pathname } = useLocation();

  return (
    <nav className={styles.nav}>
      <ul className={styles.list}>
        {PRIMARY_NAV.map((entry) => {
          const active = entry.site === site.id && isCurrent(pathname, entry.path);
          const className = `${styles.link} ${active ? styles.active : ""}`;

          // 跨站是另一个 origin，只能用普通锚点整页跳转
          if (entry.site !== site.id) {
            return (
              <li key={entry.label}>
                <a className={className} href={crossSiteUrl(entry.site, entry.path)}>
                  {entry.label}
                </a>
              </li>
            );
          }

          return (
            <li key={entry.label}>
              <NavLink className={className} to={entry.path} end={entry.path === "/"}>
                {entry.label}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** 首页只在自己这一层亮起，文章页则在其子路径下保持高亮 */
function isCurrent(pathname: string, target: string): boolean {
  if (target === "/") {
    return pathname === "/";
  }
  return pathname === target || pathname.startsWith(`${target}/`);
}
