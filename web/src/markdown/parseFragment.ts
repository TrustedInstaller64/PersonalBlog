import type { PhrasingContent, RootContent } from "mdast";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { protectLatexDelimiters } from "./latex/protectDelimiters.ts";

/**
 * 只解析、不转换的片段解析器。
 *
 * 环境内容若走一遍完整管线，会递归重入，也会把插件顺序打乱。这里只把
 * 源码变成节点挂进当前树，交给同一棵树的后续阶段统一处理。于是
 * `\begin{enumerate}\item $x^2$ 且 **加粗**\end{enumerate}` 里的公式和
 * Markdown 语法都能照常生效——这是融合，不是两套系统并列。
 */
const fragmentParser = unified().use(remarkParse).use(remarkGfm).use(remarkMath);

export function parseFragment(text: string): RootContent[] {
  return fragmentParser.parse(protectLatexDelimiters(text)).children;
}

/** 表格单元格这类只能放行内内容的位置，从段落里取出子节点 */
export function parsePhrasing(text: string): PhrasingContent[] {
  const nodes = parseFragment(text);
  const [first] = nodes;
  if (nodes.length === 1 && first?.type === "paragraph") {
    return first.children;
  }
  return nodes as unknown as PhrasingContent[];
}
