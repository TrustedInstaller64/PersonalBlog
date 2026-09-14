import type { Paragraph, Root, RootContent } from "mdast";
import type { Transformer } from "unified";
import { visit } from "unist-util-visit";
import {
  ENVIRONMENT_PATTERN,
  findMatchingEnd,
  isAlphaList,
  itemLabel,
  splitItems,
  type EnvironmentName,
} from "../latex/environments.ts";
import type {
  LatexItem,
  LatexLabel,
  LatexItemContent,
  LatexList,
  LatexTable,
  LatexTableRow,
} from "../nodes.ts";
import { parseFragment, parsePhrasing } from "../parseFragment.ts";

/**
 * 把 enumerate / tabular / center 三种环境转成节点，是原 parseBlocks 的移植。
 *
 * 必须排在定界符与文本规则之前：环境体要拿连续原文做字符串切片，
 * 而它产出的子节点又要被后两个阶段看见。
 *
 * 环境体的处理是递归的，不走第二遍遍历。原因在于片段解析出来的节点，
 * 其 position 是相对片段自身的，拿它去切整篇文档会切出错位的内容。
 */
export function remarkLatexEnvironments(): Transformer<Root, Root> {
  return (tree, file) => {
    const source = String(file.value);

    visit(tree, "paragraph", (node: Paragraph, index, parent) => {
      if (index === undefined || parent === undefined) {
        return;
      }

      const raw = rawTextOf(node, source);
      if (raw === null || !raw.includes("\\begin{")) {
        return;
      }

      const replacement = toNodes(raw);
      if (replacement === null) {
        return;
      }

      parent.children.splice(index, 1, ...replacement);
    });
  };
}

/**
 * 取段落在原文里的整段文本。
 *
 * 不能改成拼接子节点的 value：`$x^2$` 这时已经是 inlineMath 节点，
 * 它的 value 不含定界符，拼回去会把数学模式丢掉。
 */
function rawTextOf(node: Paragraph, source: string): string | null {
  const start = node.position?.start.offset;
  const end = node.position?.end.offset;
  if (start === undefined || end === undefined) {
    return null;
  }
  return source.slice(start, end);
}

/** 把一段 LaTeX 源码转成节点，其中的环境递归处理 */
function toNodes(raw: string): RootContent[] | null {
  const nodes: RootContent[] = [];
  const pattern = new RegExp(ENVIRONMENT_PATTERN.source, "g");
  let pending = "";
  let cursor = 0;
  let found = false;

  const flush = () => {
    if (pending.trim() !== "") {
      nodes.push(...parseFragment(pending));
    }
    pending = "";
  };

  while (cursor < raw.length) {
    pattern.lastIndex = cursor;
    const match = pattern.exec(raw);
    if (match === null) {
      pending += raw.slice(cursor);
      break;
    }

    const name = match[1] as EnvironmentName;
    const environmentStart = match.index;

    pending += raw.slice(cursor, environmentStart);
    flush();
    found = true;

    let bodyStart = environmentStart + match[0].length;
    let options = "";
    if (name === "enumerate" && raw[bodyStart] === "[") {
      const close = raw.indexOf("]", bodyStart);
      if (close !== -1) {
        options = raw.slice(bodyStart + 1, close);
        bodyStart = close + 1;
      }
    }

    const bodyEnd = findMatchingEnd(raw, name, bodyStart);
    if (bodyEnd === -1) {
      // 没有配对的结束标记就不当环境看待，整段交回 Markdown
      pending += raw.slice(environmentStart);
      break;
    }

    const body = raw.slice(bodyStart, bodyEnd);
    cursor = bodyEnd + `\\end{${name}}`.length;

    nodes.push(buildEnvironment(name, body, options));
  }

  flush();
  return found ? nodes : null;
}

/** 环境体里还可能嵌着环境，所以先递归一次，没有再退回普通解析 */
function contentOf(text: string): RootContent[] {
  return toNodes(text) ?? parseFragment(text);
}

function buildEnvironment(name: EnvironmentName, body: string, options: string): RootContent {
  switch (name) {
    case "tabular":
      return buildTable(body);
    case "center":
      return {
        type: "latexCenter",
        children: contentOf(body),
        data: { hName: "div", hProperties: { className: ["tac"] } },
      };
    case "enumerate":
      return buildList(body, options);
  }
}

function buildList(body: string, options: string): LatexList {
  const alpha = isAlphaList(options);

  return {
    type: "latexList",
    children: splitItems(body).map((item, index) => buildItem(item, itemLabel(index, alpha))),
    data: { hName: "ol", hProperties: { className: ["lst"] } },
  };
}

function buildItem(text: string, label: string): LatexItem {
  const marker: LatexLabel = {
    type: "latexLabel",
    children: [{ type: "text", value: label }],
    data: { hName: "span", hProperties: { className: ["ln"] } },
  };
  const content: LatexItemContent = {
    type: "latexItemContent",
    children: contentOf(text),
    data: { hName: "div", hProperties: { className: ["lc"] } },
  };

  return {
    type: "latexItem",
    children: [marker, content],
    data: { hName: "li" },
  };
}

function buildTable(body: string): LatexTable {
  const content = body.replace(/^\s*\{[^}]*\}/, "").replace(/\\hline/g, "");
  const rows = content
    .split("\\\\")
    .map((row) => row.trim())
    .filter((row) => row !== "");

  const tableRows: LatexTableRow[] = rows.map((row) => ({
    type: "latexTableRow",
    children: row.split("&").map((cell) => ({
      type: "latexTableCell" as const,
      children: parsePhrasing(cell.trim()) as LatexTableRow["children"][number]["children"],
      data: { hName: "td" },
    })),
    data: { hName: "tr" },
  }));

  return {
    type: "latexTable",
    children: tableRows,
    data: { hName: "table" },
  };
}
