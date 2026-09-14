/** 这套解析器只认这三种环境，其余（cases、aligned、matrix…）原样交给 KaTeX */
export const ENVIRONMENT_NAMES = ["enumerate", "tabular", "center"] as const;

export type EnvironmentName = (typeof ENVIRONMENT_NAMES)[number];

export const ENVIRONMENT_PATTERN = /\\begin\{(enumerate|tabular|center)\}/g;

/**
 * 从 fromIndex 起找与 \begin{name} 配对的 \end{name}，支持同名嵌套。
 * 返回 \end{name} 的起始下标，找不到返回 -1。
 */
export function findMatchingEnd(source: string, name: string, fromIndex: number): number {
  const beginToken = `\\begin{${name}}`;
  const endToken = `\\end{${name}}`;
  let depth = 0;
  let cursor = fromIndex;

  while (cursor < source.length) {
    const nextBegin = source.indexOf(beginToken, cursor);
    const nextEnd = source.indexOf(endToken, cursor);

    if (nextEnd === -1) {
      return -1;
    }

    if (nextBegin !== -1 && nextBegin < nextEnd) {
      depth += 1;
      cursor = nextBegin + beginToken.length;
    } else {
      if (depth === 0) {
        return nextEnd;
      }
      depth -= 1;
      cursor = nextEnd + endToken.length;
    }
  }

  return -1;
}

/**
 * 按顶层 \item 切分 enumerate 的内容。
 *
 * 嵌套环境里的 \item 与数学模式里的 \item 都不算切分点，否则选择题里
 * 嵌套的小问会被拆到外层来。
 */
export function splitItems(body: string): string[] {
  const items: string[] = [];
  let current: string | null = null;
  let cursor = 0;
  let environmentDepth = 0;
  let mathDepth = 0;

  while (cursor < body.length) {
    const two = body.slice(cursor, cursor + 2);

    if (two === "\\(" || two === "\\[") {
      mathDepth += 1;
      if (current !== null) current += two;
      cursor += 2;
      continue;
    }

    if (two === "\\)" || two === "\\]") {
      mathDepth = Math.max(0, mathDepth - 1);
      if (current !== null) current += two;
      cursor += 2;
      continue;
    }

    if (body.startsWith("\\begin", cursor)) {
      environmentDepth += 1;
      if (current !== null) current += "\\begin";
      cursor += 6;
      continue;
    }

    if (body.startsWith("\\end", cursor)) {
      environmentDepth = Math.max(0, environmentDepth - 1);
      if (current !== null) current += "\\end";
      cursor += 4;
      continue;
    }

    if (
      mathDepth === 0 &&
      environmentDepth === 0 &&
      body.startsWith("\\item", cursor) &&
      !isAsciiLetter(body[cursor + 5])
    ) {
      if (current !== null) items.push(current);
      current = "";
      cursor += 5;
      continue;
    }

    if (current !== null) current += body[cursor];
    cursor += 1;
  }

  if (current !== null) items.push(current);
  return items.map((item) => item.trim()).filter((item) => item !== "");
}

/** \itemize、\itemsep 这类命令不该被当成 \item 切开 */
function isAsciiLetter(char: string | undefined): boolean {
  return char !== undefined && /[a-zA-Z]/.test(char);
}

/** 判断 enumerate 的可选参数是否要求字母编号（选择题的 A/B/C/D） */
export function isAlphaList(options: string): boolean {
  return /\\(?:Alph|alph)(?![a-zA-Z])/.test(options);
}

/** 字母编号超过 26 项时退回数字，免得出现奇怪的字符 */
export function itemLabel(index: number, alpha: boolean): string {
  return alpha && index < 26 ? `${String.fromCharCode(65 + index)}.` : `(${index + 1})`;
}
