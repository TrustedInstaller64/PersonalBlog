import type { PhrasingContent, Root } from "mdast";
import type { Transformer } from "unified";
import { visit } from "unist-util-visit";
import { createTexMath } from "../latex/texMath.ts";

const DISPLAY_OPEN = "\\[";
const DISPLAY_CLOSE = "\\]";
const INLINE_OPEN = "\\(";
const INLINE_CLOSE = "\\)";

/**
 * 补上 remark-math 不覆盖的两种定界符：\( \) 与 \[ \]。
 *
 * 只遍历 text 节点，这一条顺带解决了一个原实现没有处理的问题：代码块是
 * code 节点、行内代码是 inlineCode 节点，因此代码里的 $ 与 \( 永远不会
 * 被当成公式吃掉。
 *
 * 未闭合的定界符会退化成普通文本，与写 Markdown 的直觉一致。
 */
export function remarkLatexDelimiters(): Transformer<Root, Root> {
  return (tree) => {
    visit(tree, "text", (node, index, parent) => {
      if (index === undefined || parent === undefined) {
        return;
      }
      if (!node.value.includes(INLINE_OPEN) && !node.value.includes(DISPLAY_OPEN)) {
        return;
      }

      const replacement = splitByDelimiters(node.value);
      if (replacement === null) {
        return;
      }

      parent.children.splice(index, 1, ...replacement);
      return index + replacement.length;
    });
  };
}

function splitByDelimiters(value: string): PhrasingContent[] | null {
  const pieces: PhrasingContent[] = [];
  let buffer = "";
  let cursor = 0;
  let found = false;

  const flush = () => {
    if (buffer !== "") {
      pieces.push({ type: "text", value: buffer });
    }
    buffer = "";
  };

  while (cursor < value.length) {
    const two = value.slice(cursor, cursor + 2);
    const isDisplay = two === DISPLAY_OPEN;
    const isInline = two === INLINE_OPEN;

    if (isDisplay || isInline) {
      const closeToken = isDisplay ? DISPLAY_CLOSE : INLINE_CLOSE;
      const end = value.indexOf(closeToken, cursor + 2);
      if (end !== -1) {
        flush();
        found = true;
        pieces.push(createTexMath(value.slice(cursor + 2, end), isDisplay));
        cursor = end + 2;
        continue;
      }
    }

    buffer += value[cursor];
    cursor += 1;
  }

  flush();
  return found ? pieces : null;
}
