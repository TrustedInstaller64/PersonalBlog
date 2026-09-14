/**
 * 让 \( \) \[ \] 活着穿过 Markdown 解析。
 *
 * CommonMark 把反斜杠加 ASCII 标点当作转义序列，`\(` 会被还原成一个光秃秃的
 * 左括号——LaTeX 定界符还没到插件就已经没了。这里先把反斜杠翻倍，Markdown
 * 吃掉一个，剩下的那一个正好被插件认出。
 *
 * 代码块与行内代码里的内容原样保留：那里的反斜杠是字面量，翻了倍反而会
 * 在屏幕上多出一个字符。
 */

const ESCAPABLE = new Set(["(", ")", "[", "]"]);
const MATH_OPEN = new Set(["(", "["]);
const MATH_CLOSE = new Set([")", "]"]);
const FENCE = /^(\s*)(`{3,}|~{3,})/;

interface ScanState {
  /** \[ 与 \] 可能分处两行，公式状态必须跨行保持 */
  insideMath: boolean;
}

export function protectLatexDelimiters(source: string): string {
  const lines = source.split("\n");
  const output: string[] = [];
  const state: ScanState = { insideMath: false };
  let openFence: string | null = null;

  for (const line of lines) {
    const fence = FENCE.exec(line);

    if (openFence === null && fence !== null) {
      openFence = fence[2] ?? null;
      output.push(line);
      continue;
    }

    if (openFence !== null) {
      if (fence !== null && fence[2] === openFence) {
        openFence = null;
      }
      output.push(line);
      continue;
    }

    output.push(protectLine(line, state));
  }

  return output.join("\n");
}

function protectLine(line: string, state: ScanState): string {
  let result = "";
  let cursor = 0;
  let codeFence: string | null = null;

  while (cursor < line.length) {
    if (line[cursor] === "`") {
      let run = 0;
      while (line[cursor + run] === "`") {
        run += 1;
      }
      const token = "`".repeat(run);
      if (codeFence === null) {
        codeFence = token;
      } else if (token === codeFence) {
        codeFence = null;
      }
      result += token;
      cursor += run;
      continue;
    }

    if (codeFence === null && line[cursor] === "\\") {
      const next = line[cursor + 1];

      if (next !== undefined && (MATH_OPEN.has(next) || MATH_CLOSE.has(next))) {
        result += `\\\\${next}`;
        state.insideMath = MATH_OPEN.has(next);
        cursor += 2;
        continue;
      }

      // 公式内部的反斜杠全部翻倍：内容要原封不动地交给 KaTeX，
      // 像 \, \% \_ 这些在 Markdown 眼里都是可转义序列，不护住就没了
      if (state.insideMath) {
        result += "\\\\";
        cursor += 1;
        continue;
      }

      if (next !== undefined && ESCAPABLE.has(next)) {
        result += `\\\\${next}`;
        cursor += 2;
        continue;
      }

      // 已经是转义序列，不再叠加
      if (next === "\\") {
        result += "\\\\";
        cursor += 2;
        continue;
      }
    }

    result += line[cursor];
    cursor += 1;
  }

  return result;
}
