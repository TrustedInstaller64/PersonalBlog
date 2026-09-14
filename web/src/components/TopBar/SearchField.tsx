import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useSite } from "../../app/SiteContext.tsx";
import { SearchIcon } from "../icons.tsx";
import styles from "./SearchField.module.css";

export function SearchField() {
  const site = useSite();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const query = searchParams.get("q") ?? "";
  const [keyword, setKeyword] = useState(query);

  // 浏览器前进后退时 URL 会变，输入框要跟上
  useEffect(() => {
    setKeyword(query);
  }, [query]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = keyword.trim();
    if (trimmed === "") {
      return;
    }
    navigate(`${site.searchPath}?q=${encodeURIComponent(trimmed)}`);
  }

  return (
    <form className={styles.field} role="search" onSubmit={handleSubmit}>
      <input
        className={styles.input}
        type="search"
        value={keyword}
        onChange={(event) => setKeyword(event.target.value)}
        placeholder={site.searchPlaceholder}
        aria-label={site.searchPlaceholder}
      />
      <button className={styles.submit} type="submit" aria-label="搜索">
        <SearchIcon className={styles.icon} />
      </button>
    </form>
  );
}
