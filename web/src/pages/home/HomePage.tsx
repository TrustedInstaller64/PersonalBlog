import { Link } from "react-router";
import { ScrollCue } from "../../components/ScrollCue/ScrollCue.tsx";
import { BrandMark } from "../../components/TopBar/BrandMark.tsx";
import { ExternalLinkIcon, GitHubIcon } from "../../components/icons.tsx";
import { GITHUB_URL, crossSiteUrl } from "../../sites/nav.ts";
import styles from "./HomePage.module.css";

export function HomePage() {
  return (
    <section className={styles.stage}>
      <div className={styles.hero}>
        <div className={styles.grid} aria-hidden="true" />

        <div className={styles.inner}>
          <div className={styles.intro}>
            <p className={styles.kicker}>探索 · 分享 · 创造</p>
            <h1 className={styles.headline}>欢迎来到 TrustedInstaller</h1>
            <p className={styles.tagline}>记录技术，分享灵感，构建未来。</p>

            <div className={styles.actions}>
              <Link className={styles.primaryAction} to="/articles">
                浏览文章
              </Link>
              <a className={styles.secondaryAction} href={crossSiteUrl("downloads", "/")}>
                下载资源
              </a>
            </div>

            <hr className={styles.rule} />

            <a
              className={styles.account}
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer noopener"
            >
              <GitHubIcon className={styles.accountIcon} />
              <span className={styles.accountName}>TrustedInstaller64</span>
              <ExternalLinkIcon className={styles.accountArrow} />
            </a>
          </div>

          {/* 展示字超出右边界是设计稿的效果，故整体 aria-hidden */}
          <div className={styles.showcase} aria-hidden="true">
            <BrandMark size="display" />
          </div>
        </div>

        <ScrollCue />
      </div>
    </section>
  );
}
