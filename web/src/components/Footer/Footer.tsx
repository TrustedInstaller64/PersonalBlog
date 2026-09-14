import styles from "./Footer.module.css";

export function Footer() {
  return (
    <footer className={styles.footer}>
      <p className={styles.copy}>© {new Date().getFullYear()} TrustedInstaller</p>
    </footer>
  );
}
