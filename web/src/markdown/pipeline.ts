import rehypeHighlight from "rehype-highlight";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import type { PluggableList } from "unified";
import { protectLatexDelimiters } from "./latex/protectDelimiters.ts";
import { remarkLatexDelimiters } from "./plugins/latexDelimiters.ts";
import { remarkLatexEnvironments } from "./plugins/latexEnvironments.ts";
import { remarkLatexText } from "./plugins/latexText.ts";
import { remarkMathToTex } from "./plugins/mathToTex.ts";

/**
 * 解析前的源码处理，渲染与测试都必须先过这一步。
 * 详见 protectLatexDelimiters 的说明。
 */
export function prepareSource(source: string): string {
  return protectLatexDelimiters(source);
}

/**
 * 插件顺序的唯一事实来源，渲染与测试共用同一份，不会各自漂移。
 *
 * 顺序不是随意的：环境解析需要连续的原文来做字符串切片，必须排在定界符
 * 与文本规则之前；它产出的子节点又必须被后两者看见。数学节点的统一放在
 * 最后，因为前面每一步都可能产出数学节点。
 */
export const remarkPlugins: PluggableList = [
  remarkGfm,
  remarkMath,
  remarkLatexEnvironments,
  remarkLatexDelimiters,
  remarkLatexText,
  remarkMathToTex,
];

// detect 关掉：语言以代码块上标注的为准，不猜。
// 高亮器只在文章详情页用到，那里是懒加载的，首页不承担这部分体积。
export const rehypePlugins: PluggableList = [[rehypeHighlight, { detect: false }]];
