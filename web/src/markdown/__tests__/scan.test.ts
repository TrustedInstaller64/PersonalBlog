import assert from "node:assert/strict";
import { test } from "node:test";
import {
  findMatchingEnd,
  isAlphaList,
  itemLabel,
  splitItems,
} from "../latex/environments.ts";

test("找到同名环境的配对结束位置", () => {
  const source = "\\begin{enumerate}abc\\end{enumerate}";
  const bodyStart = source.indexOf("}") + 1;
  assert.equal(findMatchingEnd(source, "enumerate", bodyStart), source.indexOf("\\end{enumerate}"));
});

test("嵌套时跳过内层的结束标记", () => {
  const source = "\\begin{enumerate}A\\begin{enumerate}B\\end{enumerate}C\\end{enumerate}";
  const bodyStart = source.indexOf("}") + 1;
  assert.equal(
    findMatchingEnd(source, "enumerate", bodyStart),
    source.lastIndexOf("\\end{enumerate}"),
  );
});

test("缺少结束标记时返回 -1", () => {
  const source = "\\begin{enumerate}abc";
  assert.equal(findMatchingEnd(source, "enumerate", source.indexOf("}") + 1), -1);
});

test("不同环境名互不干扰", () => {
  const source = "\\begin{tabular}A\\end{tabular}\\begin{enumerate}B\\end{enumerate}";
  const bodyStart = source.indexOf("}") + 1;
  assert.equal(findMatchingEnd(source, "tabular", bodyStart), source.indexOf("\\end{tabular}"));
});

test("按顶层 \\item 切分", () => {
  assert.deepEqual(splitItems("\\item 甲\\item 乙"), ["甲", "乙"]);
});

test("首尾空白被去掉", () => {
  assert.deepEqual(splitItems("  \\item   甲   \\item   乙  "), ["甲", "乙"]);
});

test("空项被丢弃", () => {
  assert.deepEqual(splitItems("\\item 甲\\item\\item 乙"), ["甲", "乙"]);
});

test("嵌套环境里的 \\item 不参与切分", () => {
  const items = splitItems("\\item 外层\\begin{enumerate}\\item 内层\\end{enumerate}");
  assert.equal(items.length, 1);
  assert.match(items[0] ?? "", /内层/);
});

test("数学模式里的 \\item 不参与切分", () => {
  const items = splitItems("\\item 含 \\(a\\item b\\) 的内容\\item 第二项");
  assert.equal(items.length, 2);
});

test("\\itemize 这类命令不算切分点", () => {
  assert.deepEqual(splitItems("\\itemize 内容"), []);
});

test("识别字母编号选项", () => {
  assert.equal(isAlphaList("label=\\Alph*."), true);
  assert.equal(isAlphaList("label=\\alph)"), true);
  assert.equal(isAlphaList("label=\\arabic*."), false);
  assert.equal(isAlphaList("label=\\alpha"), false);
});

test("字母编号超过 26 项退回数字", () => {
  assert.equal(itemLabel(0, true), "A.");
  assert.equal(itemLabel(25, true), "Z.");
  assert.equal(itemLabel(26, true), "(27)");
  assert.equal(itemLabel(0, false), "(1)");
});
