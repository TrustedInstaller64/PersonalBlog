import "katex/dist/katex.min.css";
import ReactMarkdown from "react-markdown";
import { MathSpan } from "./MathSpan.tsx";
import { prepareSource, rehypePlugins, remarkPlugins } from "./pipeline.ts";
import "./content.css";

interface MarkdownViewProps {
  source: string;
  className?: string;
}

/**
 * 正文渲染入口。样式挂在 .prose 作用域下，因为 Markdown 产出的类名
 * （lst、ln、lc、bl、hljs-*）来自数据，无法参与 CSS Modules 的哈希命名。
 */
export function MarkdownView({ source, className }: MarkdownViewProps) {
  return (
    <div className={className === undefined ? "prose" : `prose ${className}`}>
      <ReactMarkdown
        remarkPlugins={remarkPlugins}
        rehypePlugins={rehypePlugins}
        components={{ span: MathSpan }}
      >
        {prepareSource(source)}
      </ReactMarkdown>
    </div>
  );
}
