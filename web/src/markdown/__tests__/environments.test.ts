import assert from "node:assert/strict";
import { test } from "node:test";
import { render } from "./render.ts";

test("enumerate 生成带序号的列表", () => {
  const html = render("\\begin{enumerate}\\item 第一题\\item 第二题\\end{enumerate}");
  assert.match(html, /<ol class="lst">/);
  assert.match(html, /\(1\)/);
  assert.match(html, /\(2\)/);
  assert.match(html, /第一题/);
  assert.match(html, /第二题/);
});

test("同名嵌套按深度配对，两层都成列表", () => {
  const html = render(
    "\\begin{enumerate}\\item outer\\begin{enumerate}\\item inner\\end{enumerate}\\end{enumerate}",
  );

  assert.equal(html.split('<ol class="lst">').length - 1, 2);

  const outerIndex = html.indexOf("outer");
  const innerListIndex = html.indexOf('<ol class="lst">', outerIndex);
  assert.ok(outerIndex !== -1 && innerListIndex > outerIndex, "内层列表应出现在 outer 之后");
});

test("带 \\Alph 选项时用字母编号", () => {
  const html = render(
    "\\begin{enumerate}[label=\\Alph*.]\\item 选项A\\item 选项B\\item 选项C\\item 选项D\\end{enumerate}",
  );

  assert.match(html, />A\.</);
  assert.match(html, />B\.</);
  assert.match(html, />C\.</);
  assert.match(html, />D\.</);
  assert.match(html, /选项D/);
});

test("写成 \\alpha 的选项不会被误判为字母编号", () => {
  const html = render("\\begin{enumerate}[label=\\alpha]\\item 甲\\end{enumerate}");
  assert.match(html, /\(1\)/);
});

test("环境里的 Markdown 语法与公式照常生效", () => {
  const html = render("\\begin{enumerate}\\item $x^2$ 且 **加粗**\\end{enumerate}");
  assert.match(html, /data-tex="x\^2"/);
  assert.match(html, /<strong>加粗<\/strong>/);
});

test("环境前面的文本保持原样", () => {
  const html = render("以下三题：\\begin{enumerate}\\item 甲\\end{enumerate}");
  assert.match(html, /以下三题/);
  assert.match(html, /甲/);
});

test("tabular 生成表格", () => {
  const html = render("\\begin{tabular}{c|c} A & B \\\\ C & D \\end{tabular}");
  assert.match(html, /<table>/);
  assert.match(html, /<td>A<\/td>/);
  assert.match(html, /<td>B<\/td>/);
  assert.match(html, /<td>C<\/td>/);
  assert.match(html, /<td>D<\/td>/);
});

test("tabular 去掉列格式与 \\hline", () => {
  const html = render("\\begin{tabular}{c} \\hline 第一行 \\\\ \\hline 第二行 \\end{tabular}");
  assert.doesNotMatch(html, /\\hline/);
  assert.doesNotMatch(html, /\{c\}/);
  assert.match(html, /第一行/);
  assert.match(html, /第二行/);
});

test("center 居中，且内部的公式照常渲染", () => {
  const html = render("\\begin{center} 公式 $E=mc^2$ 居中 \\end{center}");
  assert.match(html, /<div class="tac">/);
  assert.match(html, /data-tex="E=mc\^2"/);
});

test("没有配对结束标记时不当作环境", () => {
  const html = render("\\begin{enumerate}\\item 缺少结束标记");
  assert.doesNotMatch(html, /<ol class="lst">/);
  assert.match(html, /缺少结束标记/);
});

test("环境之外的内容不受影响", () => {
  const html = render(
    "开头\\begin{enumerate}\\item 甲\\end{enumerate}中间\\begin{enumerate}\\item 乙\\end{enumerate}结尾",
  );
  assert.match(html, /开头/);
  assert.match(html, /中间/);
  assert.match(html, /结尾/);
  assert.equal(html.split('<ol class="lst">').length - 1, 2);
});
