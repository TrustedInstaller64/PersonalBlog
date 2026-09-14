import type { PhrasingContent } from "mdast";
import type { LatexBlank, LatexSource, LatexUnderline } from "../nodes.ts";

export interface TextRule {
  pattern: RegExp;
  /** 返回 null 表示这段匹配直接丢弃，不产出任何节点 */
  build: (match: RegExpExecArray) => PhrasingContent[] | null;
}

/**
 * 文本规则表，书写顺序即优先级。
 *
 * 顺序是这张表的全部意义所在：具体命令必须先被消耗掉，最后的孤立反斜杠
 * 规则才轮到。否则 \textbf 里的反斜杠会先被当成换行拆开。
 */
export const LATEX_TEXT_RULES: readonly TextRule[] = [
  { pattern: /\\source\{([^}]*)\}/g, build: (match) => [sourceMarker(match[1] ?? "")] },

  { pattern: /\\textbf\{([^}]*)\}/g, build: (match) => [strong(match[1] ?? "")] },
  { pattern: /\\textit\{([^}]*)\}/g, build: (match) => [emphasis(match[1] ?? "")] },
  { pattern: /\\underline\{([^}]*)\}/g, build: (match) => [underline(match[1] ?? "")] },

  // 其余样式命令只剥掉外壳，内容照常显示
  {
    pattern: /\\(?:textsf|textrm|mathrm|text|emph|overline)\{([^}]*)\}/g,
    build: (match) => [text(match[1] ?? "")],
  },

  { pattern: /\\(?:quad|qquad|qued)/g, build: () => [text("\u2003")] },
  { pattern: /\\[,;:! ]/g, build: () => [text(" ")] },

  // 这些命令在网页上没有对应表现，直接丢掉
  { pattern: /\\setcounter\{[^}]*\}\{[^}]*\}/g, build: () => null },
  { pattern: /\\(?:clearpage|newpage|par|noindent|displaystyle|centering)\b/g, build: () => null },
  { pattern: /\\vspace\*?\{[^}]*\}/g, build: () => null },
  { pattern: /\\(?:label|ref|pageref)\{[^}]*\}/g, build: () => null },

  // 这里没有 \~ \# \% \& \_ 的还原规则：Markdown 自己就是一层转义器，
  // 这些序列在解析阶段已经变回字面字符了，再处理一次反而会误伤。
  //
  // 填空线写 \_\_ 时到这一步是两个普通下划线，直接认它。
  { pattern: /_{2,}/g, build: () => [blank()] },

  // 换行。写 \\ 时 Markdown 会先把它解成一个反斜杠，所以这里匹配的是单字符；
  // 后面跟字母的排除掉，免得把没识别的命令拆成换行加文字。
  { pattern: /\\(?![a-zA-Z])/g, build: () => [{ type: "break" }] },
];

function text(value: string): PhrasingContent {
  return { type: "text", value };
}

function strong(value: string): PhrasingContent {
  return { type: "strong", children: [text(value)] };
}

function emphasis(value: string): PhrasingContent {
  return { type: "emphasis", children: [text(value)] };
}

function underline(value: string): LatexUnderline {
  return {
    type: "latexUnderline",
    children: [text(value)],
    data: { hName: "u" },
  };
}

function sourceMarker(value: string): LatexSource {
  return {
    type: "latexSource",
    children: [text(value)],
    data: { hName: "span", hProperties: { className: ["source"] } },
  };
}

function blank(): LatexBlank {
  return {
    type: "latexBlank",
    data: { hName: "span", hProperties: { className: ["bl"] } },
  };
}
