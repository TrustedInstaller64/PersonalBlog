import rehypeStringify from "rehype-stringify";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { prepareSource, rehypePlugins, remarkPlugins } from "../pipeline.ts";

/**
 * 与页面共用同一份插件数组，只把终点换成字符串。
 * 断言因此直接冲着 HTML 写，不需要引入 React 测试环境。
 */
const processor = unified()
  .use(remarkParse)
  .use(remarkPlugins)
  .use(remarkRehype)
  .use(rehypePlugins)
  .use(rehypeStringify);

export function render(source: string): string {
  return String(processor.processSync(prepareSource(source)));
}
