import styles from "./StateHint.module.css";

type HintKind = "loading" | "error" | "empty";

const DEFAULT_TEXT: Record<HintKind, string> = {
  loading: "正在加载…",
  error: "内容没能加载出来",
  empty: "这里还没有内容",
};

interface StateHintProps {
  kind: HintKind;
  message?: string;
}

export function StateHint({ kind, message }: StateHintProps) {
  return (
    <p
      className={styles.hint}
      data-kind={kind}
      role={kind === "error" ? "alert" : undefined}
    >
      {message ?? DEFAULT_TEXT[kind]}
    </p>
  );
}
