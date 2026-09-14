import katex from "katex";
import { useMemo, type ComponentPropsWithoutRef } from "react";
import type { Element } from "hast";
import type { ExtraProps } from "react-markdown";
import styles from "./MathSpan.module.css";

type MathSpanProps = ComponentPropsWithoutRef<"span"> & ExtraProps;

/**
 * 公式渲染。行内与行间都走这里，靠 data-display 区分。
 *
 * 全项目唯一一处 dangerouslySetInnerHTML：内容来自 KaTeX 对自有输入的
 * 确定性输出，且 trust 关闭，\href、\htmlClass 这类注入面不存在。
 *
 * 不用 rehype-katex 是因为它锁死 katex@0.16，与项目使用的 0.18 会在
 * node_modules 里共存两份，JS 与 CSS 版本错位导致排版出错却不报错。
 */
export function MathSpan({ node, children, ...rest }: MathSpanProps) {
  const tex = readProperty(node, "dataTex");
  const display = readProperty(node, "dataDisplay") === "true";

  const html = useMemo(
    () => (tex === null ? null : renderToHtml(tex, display)),
    [tex, display],
  );

  if (html === null) {
    return <span {...rest}>{children}</span>;
  }

  return (
    <span
      {...rest}
      className={display ? styles.display : styles.inline}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function readProperty(node: Element | undefined, key: string): string | null {
  const value = node?.properties[key];
  return typeof value === "string" ? value : null;
}

function renderToHtml(tex: string, display: boolean): string {
  try {
    return katex.renderToString(tex, {
      displayMode: display,
      output: "htmlAndMathml",
      throwOnError: false,
      strict: "ignore",
      trust: false,
    });
  } catch {
    return '<span class="math-error">公式无法渲染</span>';
  }
}
