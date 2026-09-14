import type { PhrasingContent, Root } from "mdast";
import type { Transformer } from "unified";
import { visit } from "unist-util-visit";
import { LATEX_TEXT_RULES, type TextRule } from "./latexTextRules.ts";

type Piece = { kind: "text"; value: string } | { kind: "node"; node: PhrasingContent };

/**
 * 处理文本节点里的 LaTeX 命令，是原 renderPlainText 的移植。
 *
 * 原实现按正则顺序改写字符串、再用占位符切分；这里改成维护一个片段列表，
 * 每条规则各自作用于尚未命中的文本片段。两种写法语义一致，但后者不需要
 * 往内容里塞哨兵字符。
 *
 * 只遍历 text 节点，所以 strong、emphasis 这些已经由 Markdown 解析出来的
 * 节点不会被二次处理。
 */
export function remarkLatexText(): Transformer<Root, Root> {
  return (tree) => {
    visit(tree, "text", (node, index, parent) => {
      if (index === undefined || parent === undefined) {
        return;
      }
      // 反斜杠不是唯一的触发条件：填空线写 \_\_ 时，Markdown 已经把它
      // 还原成两个普通下划线，值里根本没有反斜杠
      if (!node.value.includes("\\") && !node.value.includes("_")) {
        return;
      }

      const replacement = applyRules(node.value);
      if (replacement.length === 1 && isSameText(replacement[0], node.value)) {
        return;
      }

      parent.children.splice(index, 1, ...replacement);
      return index + replacement.length;
    });
  };
}

function isSameText(node: PhrasingContent | undefined, value: string): boolean {
  return node !== undefined && node.type === "text" && node.value === value;
}

function applyRules(value: string): PhrasingContent[] {
  let pieces: Piece[] = [{ kind: "text", value }];

  for (const rule of LATEX_TEXT_RULES) {
    const next: Piece[] = [];
    for (const piece of pieces) {
      if (piece.kind === "node") {
        next.push(piece);
      } else {
        next.push(...splitByRule(piece.value, rule));
      }
    }
    pieces = next;
  }

  const nodes: PhrasingContent[] = [];
  for (const piece of pieces) {
    if (piece.kind === "node") {
      nodes.push(piece.node);
    } else if (piece.value !== "") {
      nodes.push({ type: "text", value: piece.value });
    }
  }
  return nodes;
}

function splitByRule(value: string, rule: TextRule): Piece[] {
  // 每次新建正则，避免带 g 标志的 lastIndex 在多次调用之间残留状态
  const pattern = new RegExp(rule.pattern.source, rule.pattern.flags);
  const pieces: Piece[] = [];
  let cursor = 0;
  let match = pattern.exec(value);

  while (match !== null) {
    if (match.index > cursor) {
      pieces.push({ kind: "text", value: value.slice(cursor, match.index) });
    }

    const built = rule.build(match);
    if (built !== null) {
      for (const node of built) {
        pieces.push({ kind: "node", node });
      }
    }

    cursor = match.index + match[0].length;
    match = pattern.exec(value);
  }

  if (cursor < value.length) {
    pieces.push({ kind: "text", value: value.slice(cursor) });
  }

  return pieces;
}
