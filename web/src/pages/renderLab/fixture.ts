/**
 * 排版验证用的长文，覆盖渲染管线支持的每一种写法。
 * 只在开发环境的路由里用到，不进入生产构建。
 */
export const RENDER_FIXTURE = String.raw`# 渲染管线自检

这段用来核对 Markdown 与 LaTeX 的融合效果。正文里可以随时插入行内公式，
比如质能方程 $E = mc^2$，或者稍复杂些的 $\sum_{i=1}^{n} i = \frac{n(n+1)}{2}$。

## 行间公式

独占一行且用两个美元符号包起来的会渲染成块级公式：

$$\int_{-\infty}^{+\infty} e^{-x^2} \, dx = \sqrt{\pi}$$

LaTeX 习惯的写法也认，效果一致：

\[
\frac{\partial u}{\partial t} = \alpha \nabla^2 u
\]

行内的圆括号写法同样支持，例如 \(a^2 + b^2 = c^2\) 这个关系。

## 有序列表

\begin{enumerate}
\item 第一问：求 $f(x)$ 的定义域。
\item 第二问：证明该函数在区间内单调递增。
\item 第三问：若 $f(x) > 0$ 恒成立，求参数取值范围。
\end{enumerate}

带字母编号的选择题：

\begin{enumerate}[label=\Alph*.]
\item 充分不必要条件
\item 必要不充分条件
\item 充要条件
\item 既不充分也不必要条件
\end{enumerate}

嵌套一层也没问题：

\begin{enumerate}
\item 外层条目

\begin{enumerate}
\item 内层条目一
\item 内层条目二
\end{enumerate}

\item 第二个外层条目
\end{enumerate}

## 表格

\begin{tabular}{c|c|c}
\hline
符号 & 含义 & 单位 \\
\hline
$v$ & 速度 & m/s \\
$a$ & 加速度 & m/s² \\
\hline
\end{tabular}

## 居中

\begin{center}
当 $x \to 0$ 时，$\frac{\sin x}{x} \to 1$
\end{center}

## 文本命令

这段话里有 \textbf{加粗强调}、\textit{斜体注释} 和 \underline{下划线重点}。

出处标注写成 \source{2024 年全国卷} 这样。

填空线用于题目：答案 \_\_ \_\_ \_\_ 留在这里。

强制换行也支持：第一行\\第二行。

## 代码与公式的边界

代码块里的美元符号不该被当成公式：

\`\`\`bash
echo "价格是 $100"
awk '{print $1}'
\`\`\`

行内代码同理：\`$HOME\` 表示家目录。

## Markdown 原生语法

> 引用块、**粗体**、*斜体*、[链接](https://example.com)、\`行内代码\`。

| 列一 | 列二 |
| --- | --- |
| 甲 | 乙 |

- 无序列表项
- 另一项

1. 有序列表项
2. 另一项

\`\`\`typescript
export function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
\`\`\`
`;
