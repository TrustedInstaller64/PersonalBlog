import type { Data, Node, PhrasingContent, RootContent } from "mdast";

/**
 * LaTeX 环境的中间节点。
 *
 * 它们不参与 Markdown 的语义，最终形态由 data.hName / data.hProperties 决定，
 * 这样既能让 remark-rehype 正确落成元素，又不必给每种环境注册一个 hast 处理器。
 */
export interface LatexList extends Node {
  type: "latexList";
  children: LatexItem[];
  data?: Data;
}

export interface LatexItem extends Node {
  type: "latexItem";
  children: [LatexLabel, LatexItemContent];
  data?: Data;
}

export interface LatexLabel extends Node {
  type: "latexLabel";
  children: PhrasingContent[];
  data?: Data;
}

export interface LatexItemContent extends Node {
  type: "latexItemContent";
  children: RootContent[];
  data?: Data;
}

export interface LatexCenter extends Node {
  type: "latexCenter";
  children: RootContent[];
  data?: Data;
}

export interface LatexTable extends Node {
  type: "latexTable";
  children: LatexTableRow[];
  data?: Data;
}

export interface LatexTableRow extends Node {
  type: "latexTableRow";
  children: LatexTableCell[];
  data?: Data;
}

export interface LatexTableCell extends Node {
  type: "latexTableCell";
  children: PhrasingContent[];
  data?: Data;
}

/** \underline{} 在 mdast 里没有对应节点，落成 <u> */
export interface LatexUnderline extends Node {
  type: "latexUnderline";
  children: PhrasingContent[];
  data?: Data;
}

/** \source{} 的出处标记 */
export interface LatexSource extends Node {
  type: "latexSource";
  children: PhrasingContent[];
  data?: Data;
}

/** 连续 \_\_ 表示的填空线 */
export interface LatexBlank extends Node {
  type: "latexBlank";
  data?: Data;
}

/** 数学节点统一成一种，渲染时再看 display 决定行内还是行间 */
export interface TexMath extends Node {
  type: "texMath";
  value: string;
  display: boolean;
  data?: Data;
}

declare module "mdast" {
  interface RootContentMap {
    latexList: LatexList;
    latexItem: LatexItem;
    latexCenter: LatexCenter;
    latexTable: LatexTable;
    latexTableRow: LatexTableRow;
    texMath: TexMath;
  }

  interface PhrasingContentMap {
    latexLabel: LatexLabel;
    latexItemContent: LatexItemContent;
    latexTableCell: LatexTableCell;
    latexUnderline: LatexUnderline;
    latexSource: LatexSource;
    latexBlank: LatexBlank;
    // 数学节点两处都要登记：行内公式直接在段落里，块级公式也是 span，
    // 只是多一层 display 标记
    texMath: TexMath;
  }
}
