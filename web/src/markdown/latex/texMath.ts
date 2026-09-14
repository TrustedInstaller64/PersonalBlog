import type { TexMath } from "../nodes.ts";

/**
 * 数学节点统一成这一种形态，渲染层据此决定行内还是行间，
 * 不必分别处理 remark-math 与自家定界符产出的两套节点。
 *
 * 值走 data 属性而不是子节点，是为了让 React 侧能拿到原始 TeX 源码
 * 交给 KaTeX——转换成文本再取回来会丢转义信息。
 */
export function createTexMath(value: string, display: boolean): TexMath {
  return {
    type: "texMath",
    value,
    display,
    data: {
      hName: "span",
      hProperties: {
        dataTex: value,
        dataDisplay: display ? "true" : "false",
      },
    },
  };
}
