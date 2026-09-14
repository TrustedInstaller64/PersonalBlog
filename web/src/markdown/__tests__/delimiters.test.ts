import assert from "node:assert/strict";
import { test } from "node:test";
import { render } from "./render.ts";

test("$ 行内公式", () => {
  const html = render("设 $x^2 + y^2 = 1$ 成立");
  assert.match(html, /data-tex="x\^2 \+ y\^2 = 1"/);
  assert.match(html, /data-display="false"/);
  assert.match(html, /设 /);
  assert.match(html, / 成立/);
});

test("$$ 行间公式", () => {
  const html = render("$$\\sum_{i=1}^{n} x_i$$");
  assert.match(html, /data-display="true"/);
  assert.match(html, /data-tex="\\sum_\{i=1\}\^\{n\} x_i"/);
});

test("\\( \\) 行内公式", () => {
  const html = render("则 \\(a+b=c\\) 正确");
  assert.match(html, /data-tex="a\+b=c"/);
  assert.match(html, /data-display="false"/);
});

test("\\[ \\] 行间公式", () => {
  const html = render("\\[\\int_0^1 f(x)\\,dx\\]");
  assert.match(html, /data-display="true"/);
  assert.match(html, /data-tex="\\int_0\^1 f\(x\)\\,dx"/);
});

test("公式里的引号不会破坏属性结构", () => {
  const html = render('$a"b$');
  assert.doesNotMatch(html, /data-tex="a"b"/);
});

test("跨行的 \\[ \\] 内部同样受保护", () => {
  const html = render("\\[\n\\int_0^1 f(x)\\,dx\n\\]");
  assert.match(html, /data-display="true"/);
  assert.match(html, /\\,dx/);
});

test("公式内部的反斜杠命令原样保留", () => {
  // 数学模式的内容由 remark-math 整体接管，不经过 Markdown 的转义处理，
  // 所以 \, \% \_ 这类命令应该原封不动地到 KaTeX 手里
  assert.match(render("$a\\,b$"), /data-tex="a\\,b"/);
  assert.match(render("$50\\%$"), /data-tex="50\\%"/);
  assert.match(render("$x\\_1$"), /data-tex="x\\_1"/);
});

test("代码块里的 $ 不会被当成公式", () => {
  const html = render("```\n价格是 $100 元\n```");
  assert.doesNotMatch(html, /data-tex/);
  assert.match(html, /\$100/);
});

test("行内代码里的 $ 也不会", () => {
  const html = render("用 `$HOME` 表示家目录");
  assert.doesNotMatch(html, /data-tex/);
  assert.match(html, /\$HOME/);
});

test("代码块里的 \\( 同样不受影响", () => {
  const html = render("```latex\n\\(x+y\\)\n```");
  assert.doesNotMatch(html, /data-tex/);
});

test("未闭合的定界符退化成普通文本", () => {
  assert.doesNotMatch(render("价格 $100 元"), /data-tex/);
  assert.doesNotMatch(render("开头 \\( 没有结束"), /data-tex/);
});

test("一行里可以有多个公式", () => {
  const html = render("$a$ 与 $b$ 相加");
  assert.equal(html.split("data-tex=").length - 1, 2);
});

test("中文与公式混排不丢内容", () => {
  const html = render("已知函数 $f(x)=x^2$，求其导数。");
  assert.match(html, /已知函数/);
  assert.match(html, /，求其导数。/);
  assert.match(html, /data-tex="f\(x\)=x\^2"/);
});
