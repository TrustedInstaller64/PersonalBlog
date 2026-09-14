import type { Node, Root } from "mdast";
import type { Transformer } from "unified";
import { visit } from "unist-util-visit";
import { createTexMath } from "../latex/texMath.ts";

interface MathLikeNode {
  type: string;
  value: string;
}

/**
 * 把 remark-math 产出的 inlineMath / math 换成统一形态。
 *
 * 放在管线最后：前面每一步都可能产出数学节点，统一收口到这里，
 * 渲染层就只需要认识 texMath 一种。
 *
 * 顺带修一个 remark-math 的尖角：它的块级公式要求两个 $$ 各占一行，
 * 写在单行里的 $$x$$ 会被降级成行内。LaTeX 的书写习惯是后者，
 * 所以这里把独占整段且原文用 $$ 包裹的公式提回块级。
 */
export function remarkMathToTex(): Transformer<Root, Root> {
  return (tree, file) => {
    const source = String(file.value);

    visit(tree, (node, _index, parent) => {
      const candidate = node as unknown as MathLikeNode;
      if (candidate.type !== "inlineMath" && candidate.type !== "math") {
        return;
      }

      const display =
        candidate.type === "math" || occupiesOwnParagraph(node, parent, source);

      Object.assign(candidate, createTexMath(candidate.value, display));
    });
  };
}

function occupiesOwnParagraph(node: Node, parent: unknown, source: string): boolean {
  const container = parent as { type?: string; children?: unknown[] } | undefined;
  if (container?.type !== "paragraph" || container.children?.length !== 1) {
    return false;
  }

  const raw = rawAt(node, source);
  return raw !== null && raw.trimStart().startsWith("$$");
}

function rawAt(node: Node, source: string): string | null {
  const start = node.position?.start.offset;
  const end = node.position?.end.offset;
  if (start === undefined || end === undefined) {
    return null;
  }
  return source.slice(start, end);
}
