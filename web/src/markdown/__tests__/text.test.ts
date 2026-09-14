import assert from "node:assert/strict";
import { test } from "node:test";
import { render } from "./render.ts";

test("\\textbf 变成粗体", () => {
  assert.match(render("\\textbf{重要}"), /<strong>重要<\/strong>/);
});

test("\\textit 变成斜体", () => {
  assert.match(render("\\textit{注释}"), /<em>注释<\/em>/);
});

test("\\underline 变成下划线", () => {
  assert.match(render("\\underline{重点}"), /<u>重点<\/u>/);
});

test("\\source 变成出处标记", () => {
  assert.match(render("\\source{2024北京卷}"), /<span class="source">2024北京卷<\/span>/);
});

test("其余样式命令只剥外壳，内容保留", () => {
  const html = render("\\textrm{正常} \\emph{强调}");
  assert.match(html, /正常/);
  assert.match(html, /强调/);
  assert.doesNotMatch(html, /\\textrm|\\emph/);
});

test("转义字符还原成字面量", () => {
  const html = render("a\\~b \\#1 \\%2");
  assert.match(html, /a~b/);
  assert.match(html, /#1/);
  assert.match(html, /%2/);
});

test("\\& 由 Markdown 自己还原，插件不再插手", () => {
  // 原实现在这里要输出 &amp;，但 Markdown 的转义层已经先一步把 \& 解成 &，
  // 序列化器随后又把它编码成实体，所以断言认的是最终的字符本身
  assert.match(render("A \\& B"), /A (?:&amp;|&#x26;|&#38;) B/);
});

test("间距命令变成空白而不是被原样输出", () => {
  const html = render("左\\quad 右");
  assert.match(html, /左\u2003\s*右/);
  assert.doesNotMatch(html, /\\quad/);
});

test("排版命令被丢弃", () => {
  const html = render("\\noindent 开头\\vspace{1em}结尾\\label{x}");
  assert.doesNotMatch(html, /\\(?:noindent|vspace|label)/);
  assert.match(html, /开头/);
  assert.match(html, /结尾/);
});

test("连续的 \\_\\_ 变成填空线", () => {
  const html = render("答案 \\_\\_ \\_\\_ 在这里");
  assert.match(html, /<span class="bl">/);
  assert.match(html, /答案/);
  assert.match(html, /在这里/);
});

test("单个 \\_ 仍然是下划线字符", () => {
  const html = render("变量 a\\_b");
  assert.doesNotMatch(html, /class="bl"/);
  assert.match(html, /a_b/);
});

test("\\\\ 表示换行", () => {
  const html = render("第一行\\\\第二行");
  assert.match(html, /<br>/);
  assert.match(html, /第一行/);
  assert.match(html, /第二行/);
});

test("未识别的命令不被拆成换行", () => {
  const html = render("\\alpha 是希腊字母");
  assert.doesNotMatch(html, /<br>/);
  assert.match(html, /\\alpha/);
});
