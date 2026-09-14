import { Link } from "react-router";
import { useSite } from "../../app/SiteContext.tsx";
import { GITHUB_URL } from "../../sites/nav.ts";
import { GitHubIcon } from "../icons.tsx";
import { BrandMark } from "./BrandMark.tsx";
import { NavLinks } from "./NavLinks.tsx";
import { SearchField } from "./SearchField.tsx";
import { ThemeToggle } from "./ThemeToggle.tsx";
import styles from "./TopBar.module.css";

export function TopBar() {
  const site = useSite();

  return (
    <header className={styles.bar}>
      <div className={styles.inner}>
        <Link className={styles.brand} to="/" aria-label={`${site.title} 首页`}>
          <BrandMark />
        </Link>

        <NavLinks />

        <div className={styles.tools}>
          <SearchField />
          <span className={styles.divider} aria-hidden="true" />
          <ThemeToggle />
          <a
            className={styles.github}
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer noopener"
            aria-label="GitHub 主页"
          >
            <GitHubIcon className={styles.icon} />
          </a>
        </div>
      </div>
    </header>
  );
}
