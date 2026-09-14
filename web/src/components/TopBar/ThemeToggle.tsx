import { useEffect, useState } from "react";
import { MoonIcon, SunIcon } from "../icons.tsx";
import styles from "./ThemeToggle.module.css";

const STORAGE_KEY = "theme";
const CHOICES = ["auto", "light", "dark"] as const;

type ThemeChoice = (typeof CHOICES)[number];

const LABELS: Record<ThemeChoice, string> = {
  auto: "主题：跟随系统",
  light: "主题：浅色",
  dark: "主题：深色",
};

/**
 * 三态循环而不是二态开关：设计稿只给了一个太阳图标，但需求是跟随系统，
 * 三态让两者同时成立——跟随系统是默认项，手动选择作为覆盖。
 */
export function ThemeToggle() {
  const [choice, setChoice] = useState<ThemeChoice>(readChoice);
  const systemDark = useSystemDark();
  const dark = choice === "dark" || (choice === "auto" && systemDark);
  const Icon = dark ? MoonIcon : SunIcon;

  function cycle() {
    const next = CHOICES[(CHOICES.indexOf(choice) + 1) % CHOICES.length] ?? "auto";
    setChoice(next);
    persist(next);
  }

  return (
    <button
      type="button"
      className={styles.toggle}
      onClick={cycle}
      title={LABELS[choice]}
      aria-label={LABELS[choice]}
    >
      <Icon className={styles.icon} />
    </button>
  );
}

function readChoice(): ThemeChoice {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark") {
      return saved;
    }
  } catch {
    /* 隐私模式下读不到，跟随系统即可 */
  }
  return "auto";
}

function persist(choice: ThemeChoice) {
  const root = document.documentElement;
  if (choice === "auto") {
    delete root.dataset.theme;
  } else {
    root.dataset.theme = choice;
  }

  try {
    if (choice === "auto") {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, choice);
    }
  } catch {
    /* 存不下不影响本次会话生效 */
  }
}

const DARK_QUERY = "(prefers-color-scheme: dark)";

/** 跟随系统时图标要随系统偏好实时变化，不能只在挂载时读一次 */
function useSystemDark(): boolean {
  const [dark, setDark] = useState(() => window.matchMedia(DARK_QUERY).matches);

  useEffect(() => {
    const media = window.matchMedia(DARK_QUERY);
    const onChange = (event: MediaQueryListEvent) => setDark(event.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  return dark;
}
